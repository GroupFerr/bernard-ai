import pg from 'pg';
import {pool} from '../lib/database.ts';
const secret=process.env.BAI_NEW_PG_PASS;
if(!secret || process.env.PGUSER!=='bai_owner')throw Error('Inicialização institucional obrigatória.');
try {
  await pool.query('CREATE ROLE bai_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD '+pg.escapeLiteral(secret));
} catch {throw Error('Falha ao criar o papel técnico. Verifique a inicialização local.');}
finally {await pool.end();}
