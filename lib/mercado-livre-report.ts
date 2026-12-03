import {createHash} from 'node:crypto';
import {createToolBoundary} from './tool-authorization.ts';
import {transaction} from './database.ts';
import {syntheticSource} from './mercado-livre.ts';
import {reconcileCents} from './reconcile-cents.ts';

type Line={order:string;due:number;paid:number};
type Report={id:string;currency:'BRL';period:string;lines:Line[]};

function parseReport(raw:string):Report {
  const report=JSON.parse(raw);
  if (!report || typeof report.id!=='string' || !/^[A-Za-z0-9-]{1,64}$/.test(report.id) ||
      report.currency!=='BRL' || typeof report.period!=='string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(report.period) ||
      Object.keys(report).sort().join()!=='currency,id,lines,period' ||
      !Array.isArray(report.lines) || !report.lines.length || report.lines.length>100) throw Error('INVALID_REPORT');
  const seen=new Set<string>();
  const lines=report.lines.map((line:Line)=>{
    if (!line || Object.keys(line).sort().join()!=='due,order,paid' || typeof line.order!=='string' ||
        !/^[1-9]\d{0,18}$/.test(line.order) || seen.has(line.order)) throw Error('INVALID_ORDER');
    reconcileCents(line.due,line.paid);
    seen.add(line.order);
    return {order:line.order,due:line.due,paid:line.paid};
  });
  lines.sort((a:Line,b:Line)=>a.order<b.order?-1:1);
  return {id:report.id,currency:'BRL',period:report.period,lines};
}

// Emissor interno do operador local. O executor recebe somente a função vinculada.
export function authorizeSyntheticReport(actorId:string,taskId:string,approved:string) {
  if(typeof approved!=='string'||approved.length>32768)throw Error('INVALID_ENVELOPE');
  const request={agentId:actorId,taskId,toolId:'ml.reconcile.synthetic',argumentsJson:JSON.stringify(approved)};
  const boundary=createToolBoundary(()=>true);
  const grant=boundary.issue(request,Date.now()+60000);
  return (raw:string)=>transaction(async db=>{
    const {rows:[scope]}=await db.query(`SELECT a.role,o.author,o.source,t.state FROM tasks t
      JOIN offers o ON o.id=t.offer_id JOIN accounts a ON a.id=$1 WHERE t.id=$2
      FOR UPDATE OF t FOR SHARE OF a,o`,[actorId,taskId]);
    if(!scope)throw Error('UNKNOWN_SCOPE');
    const audit=(action:string,evidence:string)=>db.query(
      'INSERT INTO audit_events(task_id,actor,action,evidence,to_state) VALUES($1,$2,$3,$4,$5)',
      [taskId,actorId,action,evidence,scope.state]);
    async function deny(reason:string){await audit('ml.report.denied',reason);return 'denied';}
    if(scope.role!=='fundador'||scope.author!==actorId||scope.source!==syntheticSource||scope.state!=='registrada')
      return deny('scope');
    let report:Report;
    try {
      if(typeof raw!=='string'||raw.length>32768)throw Error('size');
      boundary.execute({...request,argumentsJson:JSON.stringify(raw)},grant);
      report=parseReport(raw);
    } catch {return deny('grant or report');}
    const digest=createHash('sha256').update(JSON.stringify(report)).digest('hex');
    const action='ml.report.applied.'+report.id;
    const prior=await db.query('SELECT evidence FROM audit_events WHERE task_id=$1 AND action=$2',[taskId,action]);
    if(prior.rowCount)return JSON.parse(prior.rows[0].evidence).digest===digest?'duplicate':deny('report conflict');
    const receipts=await db.query(`SELECT DISTINCT ON (resource) resource,id FROM integration_receipts
      WHERE task_id=$1 AND source=$2 AND topic='orders_v2' AND application_id=90001 AND seller_id=90002
      AND resource=ANY($3::text[]) ORDER BY resource,received_at,id`,
      [taskId,syntheticSource,report.lines.map(line=>'/orders/'+line.order)]);
    const byResource=new Map(receipts.rows.map(row=>[row.resource,row.id]));
    const lines=report.lines.map(line=>({...line,receipt:byResource.get('/orders/'+line.order)??null,
      ...reconcileCents(line.due,line.paid)}));
    await audit(action,JSON.stringify({source:syntheticSource,digest,period:report.period,currency:report.currency,lines}));
    return 'applied';
  });
}
