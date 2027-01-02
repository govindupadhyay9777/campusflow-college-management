import {createHash,randomBytes,timingSafeEqual} from 'node:crypto';
import {getPool} from './db.mjs';
export const hashToken=s=>createHash('sha256').update(s).digest('hex');
export const safeEqual=(a,b)=>{const x=Buffer.from(String(a||'')),y=Buffer.from(String(b||''));return x.length===y.length&&timingSafeEqual(x,y);};
export function cookieValue(req,name){const raw=req.headers.cookie||'';const hit=raw.split(';').map(x=>x.trim()).find(x=>x.startsWith(name+'='));return hit?hit.slice(name.length+1):null;}
export function sessionCookie(value,clear=false){return 'cf_session='+value+'; Path=/; HttpOnly; SameSite=Lax; Secure'+(clear?'; Max-Age=0':'; Max-Age=28800');}
export function allowedOrigin(req){
 const origin=req.headers.origin;
 if(!origin)return false;
 try{return new URL(origin).host===req.headers.host&&new URL(origin).protocol==='https:';}catch{return false;}
}
export async function loadSession(req){
 const token=cookieValue(req,'cf_session');
 if(!token||!/^[0-9a-f]{64}$/.test(token))return null;
 const {rows}=await getPool().query(
  `SELECT s.id AS session_id,s.csrf_hash,u.id,u.email,u.role,u.display_name
   FROM sessions s JOIN users u ON u.id=s.user_id
   WHERE s.token_hash=$1 AND s.revoked_at IS NULL AND s.expires_at>now() AND u.active=true`,[hashToken(token)]
 );
 return rows[0]||null;
}
export function requireCsrf(req,session){const v=req.headers['x-csrf-token'];return typeof v==='string'&&safeEqual(hashToken(v),session.csrf_hash);}
export function randomToken(){return randomBytes(32).toString('hex');}
