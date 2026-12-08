import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {pool,transaction} from '../lib/database.ts';
try {
 for(const [version,file] of [[1,'001_foundation.sql'],[2,'002_directory.sql'],[3,'003_pilot.sql'],[4,'004_pilot_control.sql'],[5,'005_generative.sql'],[6,'006_lia_qualification.sql'],[7,'007_rex.sql'],[8,'008_integration_receipts.sql'],[9,'009_commercial.sql'],[10,'010_intelligence.sql'],[11,'011_affiliate_sales.sql'],[12,'012_affiliate_links.sql']]){
 const sql=await fs.readFile(new URL('../db/'+file,import.meta.url),'utf8');
 const digest=createHash('sha256').update(sql).digest('hex');
 await transaction(async db=>{
  await db.query('SELECT pg_advisory_xact_lock(440005)');
  await db.query('CREATE TABLE IF NOT EXISTS migrations (version integer PRIMARY KEY, digest text NOT NULL)');
  const previous=await db.query('SELECT digest FROM migrations WHERE version=$1',[version]);
  if(previous.rowCount){if(previous.rows[0].digest!==digest)throw Error('Migração aplicada diverge da fonte.');return;}
  await db.query(sql);await db.query('INSERT INTO migrations VALUES($1,$2)',[version,digest]);
 });console.log('Migração conferida:',version);
 }
} finally {await pool.end();}
