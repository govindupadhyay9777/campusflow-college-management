const {test}=require('node:test');
const assert=require('node:assert/strict');
const {attendanceRate,summarize}=require('../lib/attendance.cjs');
test('no records is not reported as 100%',()=>assert.equal(attendanceRate([]),null));
test('unmarked is excluded from denominator',()=>assert.equal(attendanceRate(['present','unmarked','absent']),50));
test('all present is 100%',()=>assert.equal(attendanceRate(['present','present']),100));
test('all absent is 0%',()=>assert.equal(attendanceRate(['absent','absent']),0));
test('summary distinguishes unmarked records',()=>assert.deepEqual(summarize(['present','absent','unmarked']),{present:1,absent:1,unmarked:1,rate:50}));
