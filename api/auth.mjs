import argon2 from 'argon2';
import {z} from 'zod';
import {getPool} from '../lib/db.mjs';
import {hashToken,randomToken,sessionCookie,loadSession,requireCsrf,allowedOrigin,cookieValue} from '../lib/session.mjs';
const credentials=z.object({email:z.email().max(254),password:z.string().min(1).max(512)});
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
 const action=String(req.query?.action||'me');
 try{
  if(req.method==='GET'&&action==='me'){
   const session=await loadSession(req);
   if(!session)return res.status(401).json({error:'Unauthorized'});
   const csrf=randomToken();await getPool().query('UPDATE sessions SET csrf_hash=$1 WHERE id=$2',[hashToken(csrf),session.session_id]);return res.status(200).json({user:{id:session.id,email:session.email,role:session.role,name:session.display_name},csrf});
  }
  if(req.method!=='POST'||!allowedOrigin(req))return res.status(403).json({error:'Forbidden'});
  if(action==='login'){
   const parsed=credentials.safeParse(req.body);
   if(!parsed.success)return res.status(400).json({error:'Invalid credentials format'});
   const email=parsed.data.email.toLowerCase().trim(),pool=getPool();
   const recent=await pool.query('SELECT count(*)::int AS n FROM login_attempts WHERE email=$1 AND attempted_at>now()-interval \'15 minutes\' AND successful=false',[email]);
   if(recent.rows[0].n>=8)return res.status(429).json({error:'Too many attempts; try later'});
   const {rows}=await pool.query('SELECT id,email,display_name,role,password_hash FROM users WHERE email=$1 AND active=true',[email]);
   let ok=false;if(rows.length){ok=await argon2.verify(rows[0].password_hash,parsed.data.password).catch(()=>false);}
   await pool.query('INSERT INTO login_attempts(email,successful) VALUES($1,$2)',[email,ok]);
   if(!ok)return res.status(401).json({error:'Invalid email or password'});
   const token=randomToken(),csrf=randomToken();
   await pool.query('INSERT INTO sessions(user_id,token_hash,csrf_hash,expires_at) VALUES($1,$2,$3,now()+interval \'8 hours\')',[rows[0].id,hashToken(token),hashToken(csrf)]);
   res.setHeader('Set-Cookie',sessionCookie(token));
   return res.status(200).json({user:{id:rows[0].id,name:rows[0].display_name,email:rows[0].email,role:rows[0].role},csrf});
  }
  if(action==='logout'){
   const session=await loadSession(req);
   if(!session||!requireCsrf(req,session))return res.status(403).json({error:'Forbidden'});
   await getPool().query('UPDATE sessions SET revoked_at=now() WHERE id=$1',[session.session_id]);
   res.setHeader('Set-Cookie',sessionCookie('',true));
   return res.status(200).json({ok:true});
  }
  return res.status(404).json({error:'Not found'});
 }catch(err){
  if(err.statusCode===503)return res.status(503).json({error:'Database not configured'});
  console.error('Auth request failed',err?.code||'internal_error');
  return res.status(500).json({error:'Internal server error'});
 }
}
