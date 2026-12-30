'use strict';
const assert=require('node:assert/strict');
const {challenge,actions,use,end,chooseMark,markOptions,resolveAutomaticMarks,drain}=require('./engine');
const unit=(id,uid,hp=1)=>({id,uid,hp,ready:true,buff:0});
function state(a,b,cur=0){
 const s=challenge('spend');s.trial=false;s.cur=cur;s.win=null;s.pending=[];
 Object.assign(s.p[0],{echo:a,board:[unit(3,1)],hand:[],coin:false});
 Object.assign(s.p[1],{echo:b,board:[unit(1,2)],hand:[],coin:false});
 return s;
}
function trade(s){assert.ok(use(s,actions(s).find(a=>a.k==='hit'&&a.target>=0)));return s;}
for(const cur of [0,1]){
 for(const [a,b] of [['',''],['F','B'],['','B'],['F','']]){
  const s=trade(state(a,b,cur));
  assert.equal(s.pending.length,0);
  assert.deepEqual(s.p.map(p=>p.echo),['F','B']);
  assert.equal(chooseMark(s,''),false);
  assert.equal(end(s),true,'no extra choice blocks turn end');
 }
 for(const first of ['F','']){
  const s=trade(state('B','F',cur));
  assert.deepEqual(markOptions(s),['F','']);assert.equal(end(s),false);
  assert.equal(chooseMark(s,'B'),false);
  assert.ok(chooseMark(s,first));assert.deepEqual(markOptions(s),['B','']);
  assert.ok(chooseMark(s,'B'));assert.equal(s.pending.length,0);
  assert.deepEqual(s.p.map(p=>p.echo),[first||'B','B']);assert.ok(end(s));
 }
}
// The second queued mark must be evaluated against the result of the first.
for(const old of ['','F','B']){
 const s=state(old,'');
 s.pending=[{i:0,mark:'F',name:'first'},{i:0,mark:'F',name:'second'},{i:0,mark:'B',name:'third'},{i:1,mark:'B',name:'fourth'}];
 resolveAutomaticMarks(s);
 if(old==='B'){assert.ok(chooseMark(s,'F'));}
 assert.equal(s.pending[0].name,'third');assert.deepEqual(markOptions(s),['B','']);
 assert.ok(chooseMark(s,'B'));assert.equal(s.pending.length,0);assert.deepEqual(s.p.map(p=>p.echo),['B','B']);
}
// The flexible death mark requires a choice, but can never be discarded into an empty slot.
for(const e of ['','F','B']){
 const s=state(e,'');s.pending=[{i:0,mark:'X',name:'flex'},{i:0,mark:'B',name:'fixed'}];
 resolveAutomaticMarks(s);assert.deepEqual(markOptions(s),['F','B']);
 assert.equal(chooseMark(s,''),false);assert.ok(chooseMark(s,'B'));assert.equal(s.pending.length,0);
 assert.equal(s.p[0].echo,'B');
}
const s=trade(state('B','F',1));drain(s);assert.equal(s.pending.length,0);
console.log('Marks: empty/same autosave, both turns, queue order, flexible marks, invalid choices, CPU drain and turn progression passed.');
