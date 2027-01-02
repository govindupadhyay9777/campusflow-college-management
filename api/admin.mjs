import {z} from 'zod';
import {getPool} from '../lib/db.mjs';
import {loadSession,requireCsrf,allowedOrigin,randomToken,hashToken} from '../lib/session.mjs';
const invitation=z.object({email:z.email().max(254),role:z.enum(['student','teacher']),courseId:z.uuid().optional(),departmentId:z.uuid().optional()});
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 try{
  const actor=await loadSession(req);
  if(!actor)return res.status(401).json({error:'Unauthorized'});
  if(actor.role!=='admin')return res.status(403).json({error:'Admin required'});
  if(req.method==='GET'){
   const result=await getPool().query(`SELECT
    (SELECT count(*)::int FROM students WHERE status='active') AS active_students,
    (SELECT count(*)::int FROM teachers) AS teachers,
    (SELECT count(*)::int FROM courses) AS courses,
    (SELECT count(*)::int FROM class_sessions WHERE status='finalized') AS finalized_sessions`);
   return res.status(200).json(result.rows[0]);
  }
  if(req.method!=='POST'||!allowedOrigin(req)||!requireCsrf(req,actor))return res.status(403).json({error:'Forbidden'});
  const data=invitation.safeParse(req.body);
  if(!data.success)return res.status(400).json({error:'Invalid invitation request'});
  const {role}=data.data;
  if((role==='student'&&!data.data.courseId)||(role==='teacher'&&!data.data.departmentId))return res.status(400).json({error:'Course or department is required'});
  const email=data.data.email.toLowerCase().trim(),token=randomToken();
  const r=await getPool().query(
   `INSERT INTO invitations(token_hash,email,role,course_id,department_id,created_by,expires_at)
    VALUES($1,$2,$3,$4,$5,$6,now()+interval '48 hours') RETURNING id,expires_at`,
   [hashToken(token),email,role,data.data.courseId||null,data.data.departmentId||null,actor.id]);
  await getPool().query('INSERT INTO audit_logs(actor_id,action,entity_type,entity_id) VALUES($1,$2,$3,$4)',[actor.id,'create_invitation','invitation',r.rows[0].id]);
  // Deliver this one-time token to the invited person only using an approved channel.
  return res.status(201).json({invitation:token,expiresAt:r.rows[0].expires_at});
 }catch(err){
  if(err.statusCode===503)return res.status(503).json({error:'Database not configured'});
  if(err.code==='23503')return res.status(400).json({error:'Course or department does not exist'});
  console.error('Admin operation failed',err.code||'internal_error');
  return res.status(500).json({error:'Internal server error'});
 }
}
