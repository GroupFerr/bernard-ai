import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import {promisify} from 'node:util';
const derive=promisify(scrypt);
export async function encodePassword(password:string){
 if(password.length<14 || password.length>128) throw Error('Use entre 14 e 128 caracteres.');
 const salt=randomBytes(16).toString('hex');
 return salt+':'+((await derive(password,salt,64)) as Buffer).toString('hex');
}
export async function matches(password:string,encoded:string){
 if(password.length>128)return false;
 const [salt,hex]=encoded.split(':');const key=await derive(password,salt,64) as Buffer;
 return timingSafeEqual(key,Buffer.from(hex,'hex'));
}
