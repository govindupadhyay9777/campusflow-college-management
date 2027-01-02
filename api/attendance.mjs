import {z} from 'zod';
import {getPool} from '../lib/db.mjs';
import {loadSession,requireCsrf,allowedOrigin} from '../lib/session.mjs';
const submission=z.object({
 sessionId:z.uuid(),
 marks:z.array(z.object({studentId:z.uuid(),status:z.enum(['present','absent'])})).min(1).max(1000)
});
function respond(res,status,data){res.setHeader('Cache-Control','no-store');return res.status(status).json(data);}
export default async function handler(req,res){
 let actor;
 try{
  actor=await loadSession(req);
  if(!actor)return respond(res,401,{error:'Unauthorized'});
  if(req.method==='GET'){
   if(actor.role==='student'){
    const r=await getPool().query(
     `SELECT cs.id AS session_id,cs.starts_at,sub.code AS subject_code,sub.name AS subject,ar.status
      FROM attendance_records ar
      JOIN class_sessions cs ON cs.id=ar.session_id
      JOIN subjects sub ON sub.id=cs.subject_id
      WHERE ar.student_id=$1 AND cs.status='finalized' ORDER BY cs.starts_at DESC LIMIT 500`,[actor.id]);
    const total=r.rows.length,present=r.rows.filter(x=>x.status==='present').length;
    return respond(res,200,{records:r.rows,rate:total?Math.round(present/total*100):null});
   }
   if(actor.role==='teacher'){
    const r=await getPool().query(
     `SELECT cs.id,cs.starts_at,cs.status,sub.name AS subject,sec.label AS section
      FROM class_sessions cs JOIN teacher_assignments ta
        ON ta.teacher_id=$1 AND ta.section_id=cs.section_id AND ta.subject_id=cs.subject_id
      JOIN subjects sub ON sub.id=cs.subject_id JOIN class_sections sec ON sec.id=cs.section_id
      ORDER BY cs.starts_at DESC LIMIT 200`,[actor.id]);
    return respond(res,200,{sessions:r.rows});
   }
   return respond(res,403,{error:'Access denied'});
  }
  if(req.method!=='POST'||!allowedOrigin(req)||!requireCsrf(req,actor))return respond(res,403,{error:'Forbidden'});
  if(actor.role!=='teacher')return respond(res,403,{error:'Teacher access required'});
  const payload=submission.safeParse(req.body);
  if(!payload.success)return respond(res,400,{error:'Invalid attendance submission'});
  const {sessionId,marks}=payload.data;
  if(new Set(marks.map(x=>x.studentId)).size!==marks.length)return respond(res,400,{error:'Duplicate student marks'});
  const client=await getPool().connect();
  try{
   await client.query('BEGIN');
   const sess=await client.query(
    `SELECT cs.id,cs.section_id,cs.status,cs.starts_at FROM class_sessions cs
      JOIN teacher_assignments ta ON ta.section_id=cs.section_id AND ta.subject_id=cs.subject_id AND ta.teacher_id=$2
      WHERE cs.id=$1 FOR UPDATE OF cs`,[sessionId,actor.id]);
   if(!sess.rows.length){await client.query('ROLLBACK');return respond(res,403,{error:'Class is not assigned to this teacher'});}
   const current=sess.rows[0];
   if(current.status!=='draft'||new Date(current.starts_at)>new Date()){
    await client.query('ROLLBACK');return respond(res,409,{error:'Class is already finalized, cancelled, or in the future'});
   }
   const students=await client.query(
    `SELECT e.student_id FROM enrollments e JOIN students st ON st.user_id=e.student_id
     WHERE e.section_id=$1 AND e.withdrawn_at IS NULL AND st.status='active'`,[current.section_id]);
   const expected=new Set(students.rows.map(x=>x.student_id));
   if(!expected.size||expected.size!==marks.length||marks.some(x=>!expected.has(x.studentId))){
    await client.query('ROLLBACK');return respond(res,400,{error:'Marks must include every active student in this section'});
   }
   for(const mark of marks){
    await client.query('INSERT INTO attendance_records(session_id,student_id,status,updated_by) VALUES($1,$2,$3,$4)',
      [sessionId,mark.studentId,mark.status,actor.id]);
   }
   await client.query("UPDATE class_sessions SET status='finalized',finalized_at=now() WHERE id=$1",[sessionId]);
   await client.query('INSERT INTO audit_logs(actor_id,action,entity_type,entity_id,after_data) VALUES($1,$2,$3,$4,$5)',[actor.id,'finalize_attendance','class_session',sessionId,JSON.stringify({count:marks.length})]);
   await client.query('COMMIT');
   return respond(res,200,{ok:true,marked:marks.length});
  }catch(err){
   await client.query('ROLLBACK').catch(()=>{});
   if(err.code==='23505')return respond(res,409,{error:'Attendance already exists'});
   console.error('Attendance write failed',err.code||'internal_error');
   return respond(res,500,{error:'Unable to save attendance'});
  }finally{client.release();}
 }catch(err){
  if(err.statusCode===503)return respond(res,503,{error:'Database not configured'});
  console.error('Attendance request failed',err.code||'internal_error');
  return respond(res,500,{error:'Internal server error'});
 }
}
