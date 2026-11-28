import {pool} from '../lib/database.ts';
import {encodePassword} from '../lib/password.ts';
import {createInterface} from 'node:readline/promises';
import {Writable} from 'node:stream';
const [login,role]=process.argv.slice(2);
if(!/^[a-z0-9._-]{3,48}$/.test(login||'') || !['fundador','analista','revisor'].includes(role))throw Error('Uso: npm run account -- identificador papel');
if(!process.stdin.isTTY)throw Error('Use um terminal local interativo.');
const rl=createInterface({input:process.stdin,output:new Writable({write(c,e,done){done()}}),terminal:true});
try {
 process.stdout.write('Senha local (oculta): ');const password=await rl.question('');
 process.stdout.write('\nConfirme a senha: ');if(password!==await rl.question(''))throw Error('Confirmação divergente.');
 await pool.query('INSERT INTO accounts(login,role,password_hash) VALUES($1,$2,$3)',[login,role,await encodePassword(password)]);
 console.log('\nConta criada.');
}finally{rl.close();await pool.end();}
