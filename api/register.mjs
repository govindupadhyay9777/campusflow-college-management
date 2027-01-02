import argon2 from 'argon2';
import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import {getPool} from '../lib/db.mjs';
import {hashToken,allowedOrigin} from '../lib/session.mjs';
const input=z.object({invitation:z.string().regex(/^[a-f0-9]{64}$/),name:z.string().trim().min(2).max(160),password:z.string().min(12).max(128)});
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
 if(!allowedOrigin(req))return res.status(403).json({error:'Forbidden'});
 const parsed=input.safeParse(req.body);
 if(!parsed.success)return res.status(400).json({error:'Invalid registration details'});
 let client;
 try{
  client=await getPool().connect();await client.query('BEGIN');
  const result=await client.query(
   `SELECT * FROM invitations WHERE token_hash=$1 AND used_at IS NULL AND expires_at>now() FOR UPDATE`,[hashToken(parsed.data.invitation)]);
  if(!result.rows.length){await client.query('ROLLBACK');return res.status(400).json({error:'Invitation is invalid or expired'});}
  const invite=result.rows[0];const passwordHash=await argon2.hash(parsed.data.password,{type:argon2.argon2id});
  const user=await client.query(
   'INSERT INTO users(email,password_hash,role,display_name) VALUES($1,$2,$3,$4) RETURNING id',
   [invite.email,passwordHash,invite.role,parsed.data.name]);
  const id=user.rows[0].id;
  if(invite.role==='student')await client.query('INSERT INTO students(user_id,enrollment_number,course_id) VALUES($1,$2,$3)',[id,'CF-'+randomUUID().slice(0,12).toUpperCase(),invite.course_id]);
  else if(invite.role==='teacher')await client.query('INSERT INTO teachers(user_id,employee_number,department_id) VALUES($1,$2,$3)',[id,'T-'+randomUUID().slice(0,12).toUpperCase(),invite.department_id]);
  else throw Error('Unsupported invitation role');
  await client.query('UPDATE invitations SET used_at=now() WHERE id=$1',[invite.id]);
  await client.query('INSERT INTO audit_logs(actor_id,action,entity_type,entity_id) VALUES($1,$2,$3,$4)',[invite.created_by,'invitation_accepted','user',id]);
  await client.query('COMMIT');
  return res.status(201).json({ok:true,message:'Account created. You may sign in.'});
 }catch(err){
  if(client)await client.query('ROLLBACK').catch(()=>{});
  if(err.code==='23505')return res.status(409).json({error:'Account already exists'});
  if(err.statusCode===503)return res.status(503).json({error:'Database not configured'});
  console.error('Registration failed',err.code||'internal_error');
  return res.status(500).json({error:'Registration failed'});
 }finally{client?.release();}
}
