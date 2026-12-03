import {createToolBoundary} from './tool-authorization.ts';
import {transaction} from './database.ts';

export const syntheticSource = 'mercado-livre:synthetic:orders_v2';
const toolId = 'integration.receipt.synthetic';
const fields = ['_id','resource','topic','user_id','application_id','attempts','sent','received'];

function instant(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(+date) && date.toISOString() === value;
}

function parseEvent(raw: string) {
  const event = JSON.parse(raw);
  if (!event || typeof event !== 'object' || fields.length !== Object.keys(event).length ||
      !fields.every(field => Object.hasOwn(event,field)) ||
      typeof event._id !== 'string' || !/^[a-zA-Z0-9-]{1,80}$/.test(event._id) ||
      typeof event.resource !== 'string' || !/^\/orders\/[1-9]\d{0,18}$/.test(event.resource) ||
      event.topic !== 'orders_v2' || event.application_id !== 90001 || event.user_id !== 90002 ||
      !Number.isSafeInteger(event.attempts) || event.attempts < 1 ||
      !instant(event.sent) || !instant(event.received) || event.sent < event.received) throw Error('INVALID_EVENT');
  return event;
}

// Server-side fixture controller. Only the returned receive function crosses the dispatch boundary.
export function authorizeSyntheticDelivery(actorId: string, taskId: string, approvedRaw: string) {
  if (typeof approvedRaw !== 'string' || approvedRaw.length > 2048) throw Error('INVALID_ENVELOPE');
  const request = {agentId:actorId, taskId, toolId, argumentsJson:JSON.stringify(approvedRaw)};
  const boundary = createToolBoundary(() => true);
  const grant = boundary.issue(request, Date.now() + 60_000);
  return (raw: string) => transaction(async db => {
    const scope = await db.query(`SELECT a.role,t.state,o.author,o.source FROM accounts a
      JOIN tasks t ON t.id=$2 JOIN offers o ON o.id=t.offer_id WHERE a.id=$1 FOR SHARE OF a,t,o`,[actorId,taskId]);
    const row = scope.rows[0];
    if (!row) throw Error('UNKNOWN_SCOPE');
    async function audit(action: string, evidence: string) {
      await db.query('INSERT INTO audit_events(task_id,actor,action,evidence,to_state) VALUES($1,$2,$3,$4,$5)',
        [taskId,actorId,'ml.synthetic.'+action,evidence,row.state]);
      return action;
    }
    if (row.role !== 'fundador' || row.author !== actorId || row.state !== 'registrada' || row.source !== syntheticSource)
      return audit('denied','scope');
    let event;
    try {
      if (typeof raw !== 'string' || raw.length > 2048) throw Error('size');
      boundary.execute({...request,argumentsJson:JSON.stringify(raw)},grant);
      event = parseEvent(raw);
    } catch {
      return audit('denied','invalid grant or payload');
    }
    const values = [syntheticSource,event._id,taskId,event.resource,event.topic,event.application_id,event.user_id,event.received];
    const inserted = await db.query(`INSERT INTO integration_receipts
      (source,event_id,task_id,resource,topic,application_id,seller_id,received_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8)
      ON CONFLICT(source,event_id) DO NOTHING RETURNING id`,values);
    if (inserted.rowCount) return audit('created',inserted.rows[0].id);
    const existing = await db.query(`SELECT id FROM integration_receipts WHERE source=$1 AND event_id=$2 AND
      task_id=$3 AND resource=$4 AND topic=$5 AND application_id=$6 AND seller_id=$7 AND received_at=$8`,values);
    return existing.rowCount ? 'duplicate' : audit('denied','event identity conflict');
  });
}
