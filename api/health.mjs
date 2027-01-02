import {getPool} from '../lib/db.mjs';
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='GET')return res.status(405).json({error:'Method not allowed'});
 try{await getPool().query('SELECT 1');return res.status(200).json({status:'ok',database:'connected'});}
 catch{return res.status(503).json({status:'unavailable',database:'unavailable'});}
}
