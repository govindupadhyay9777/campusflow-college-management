'use strict';
function attendanceRate(records){
 const valid=records.filter(x=>x==='present'||x==='absent');
 if(!valid.length)return null;
 return Math.round(valid.filter(x=>x==='present').length/valid.length*100);
}
function summarize(records){
 const present=records.filter(x=>x==='present').length;
 const absent=records.filter(x=>x==='absent').length;
 return {present,absent,unmarked:records.length-present-absent,rate:attendanceRate(records)};
}
module.exports={attendanceRate,summarize};
