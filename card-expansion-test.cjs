'use strict';
const A=require('node:assert/strict');
const E=require('./engine'),{C,actions,use,drain,create,starter,end,codeDeck,deckFromCode,attackStat,attackPreview,hasTag}=E;
const FX=require('./fx');
const unit=(id,uid,hp=C[id].h,ready=true)=>({id,uid,hp,ready,buff:0});
const names=['灰の炉','月の鐘楼','葬鐘の回廊'];
function arena(id,echo='',side=0){
 const s=create(starter(names[0]),starter(names[1]),side,()=>.5);s.t=4;s.cur=side;s.uid=30;
 for(const p of s.p)Object.assign(p,{hp:16,board:[],draw:[0,1,2,3,4,5],hand:[],mana:10,max:10,echo:'',coin:false});
 s.p[side].hand=[id];s.p[side].echo=echo;return s;
}
function act(s,predicate){const a=actions(s).find(predicate);A.ok(a,'legal action not found');A.ok(use(s,a));return a;}
const cast=(s,echo='',target)=>act(s,a=>a.k==='play'&&a.h===0&&a.e===echo&&(target===undefined||a.target===target));
A.equal(C.length,30);
for(const name of names){
 const d=starter(name);A.equal(d.length,20);A.equal(new Set(d).size,10);
 const counts=C.map((_,i)=>d.filter(x=>x===i).length),code=codeDeck(counts);
 A.match(code,/^R2-[012]{30}$/);A.deepEqual(deckFromCode(code),counts);
}
const old=[...Array(10).fill(2),...Array(10).fill(0)];
A.equal(codeDeck(old),'R1-'+old.join(''));A.deepEqual(deckFromCode(codeDeck(old)),old);
A.equal(codeDeck([...old,...Array(10).fill(0)]),'R1-'+old.join(''));
A.equal(deckFromCode('R2-'+Array(30).fill(2).join('')),null);
A.equal(deckFromCode('R1-'+Array(20).fill(0).join('')),null);
A.equal(deckFromCode('R2-'+Array(29).fill(0).join('')),null);
{
 const s=arena(9,'F');cast(s,'F');A.equal(s.p[0].board[0].ready,true);A.equal(C[9].a,5);
 act(s,a=>a.k==='hit'&&a.target===-1);A.equal(s.p[1].hp,11);const saved=arena(9,'F');cast(saved);A.equal(saved.p[0].board[0].ready,false);A.equal(saved.p[0].echo,'F');
}
for(const side of [0,1]){
 const s=arena(20,'F',side),p=s.p[side];
 cast(s,'F');A.equal(p.hand.length,2);A.equal(p.draw.length,4);A.equal(p.echo,'');A.equal(p.board[0].ready,true);
 const saved=arena(20,'F',side);cast(saved);A.equal(saved.p[side].hand.length,0);A.equal(saved.p[side].echo,'F');
}
{
 const s=arena(21);cast(s);A.equal(s.p[0].hp,14);A.equal(s.p[0].hand.length,2);A.equal(s.p[0].mana,9);
 const lethal=arena(21);lethal.p[0].hp=2;cast(lethal);A.equal(lethal.win,1);A.equal(lethal.p[0].draw.length,6);
 const exhausted=arena(21);exhausted.p[0].draw=[0];cast(exhausted);A.equal(exhausted.win,1);A.deepEqual(exhausted.p[0].hand,[0]);
}
{
 const s=arena(22,'F');const before=FX.freeze(s);const a=cast(s,'F');
 A.equal(s.p[0].mana,7);A.equal(s.p[0].board.length,2);A.equal(new Set(s.p[0].board.map(u=>u.uid)).size,2);
 A.ok(s.p[0].board.every(u=>u.id===22&&u.ready));A.equal(s.p[0].echo,'');
 A.equal(FX.plan(before,s,a).events.filter(x=>x.kind==='summon').length,2);
 const full=arena(22,'F');full.p[0].board=[1,2,3,4].map(uid=>unit(10,uid));
 A.equal(actions(full).filter(x=>x.e==='F').length,0);cast(full);
 A.equal(full.p[0].board.length,5);A.equal(full.p[0].echo,'F');
}
{
 const s=arena(23);s.p[1].board=[unit(12,1),unit(23,2)];cast(s);const uid=s.uid;
 const targets=actions(s).filter(a=>a.k==='hit'&&a.uid===uid).map(a=>a.target);
 A.deepEqual(targets,[-1,1],'intimidate ignores guard and cannot attack enemy intimidate');
 A.ok(end(s));s.p[1].hand=[26];s.p[1].mana=10;
 A.ok(actions(s).filter(a=>a.k==='hit').every(a=>a.target!==uid),'cannot be attacked even by another intimidate');
 cast(s,'',uid);A.ok(!s.p[0].board.some(u=>u.uid===uid),'spell destruction works');
}
for(const echo of ['','B']){
 const s=arena(24,echo);cast(s,echo);const p=s.p[0];
 A.equal(p.hand.length,echo?2:1);A.ok(hasTag(C[p.board[0].id],'g'));A.equal(p.hp,16);
}
{
 const s=arena(25);A.equal(actions(s).filter(a=>a.k==='play').length,0);
 s.p[1].board=[unit(14,1)];cast(s,'',1);A.equal(s.p[1].board[0].hp,3);A.equal(s.p[0].hand.length,1);
}
{
 const s=arena(26);s.p[1].board=[unit(14,1)];cast(s,'',1);A.equal(s.p[1].board.length,0);
 drain(s);A.equal(s.p[1].echo,'F');
}
{
 const s=arena(27);A.equal(actions(s).filter(a=>a.k==='play').length,0);
 s.p[0].board=[unit(10,1,1)];s.p[1].board=[unit(12,2,2)];
 const before=FX.freeze(s);const a=cast(s);
 const u=s.p[0].board[0];A.deepEqual([attackStat(u),u.hp,u.maxHp],[2,2,3]);
 A.ok(FX.plan(before,s,a).events.some(x=>x.kind==='teamBuff'));
 A.equal(s.p[1].board[0].hp,2);A.ok(end(s));A.ok(end(s));A.equal(attackStat(u),2);
 const hit=actions(s).find(a=>a.k==='hit'&&a.target===2);A.equal(attackPreview(s,hit).theirs,true);
}
{
 const s=arena(28);s.p[0].hp=17;cast(s);A.equal(s.p[0].hp,17);
 A.ok(end(s));A.equal(s.p[0].hp,17);A.ok(end(s));A.equal(s.p[0].hp,19);
 A.ok(end(s));A.ok(end(s));A.equal(s.p[0].hp,20);
}
{
 const s=arena(29);A.equal(actions(s).filter(a=>a.k==='play').length,0);
 s.p[0].board=[{...unit(10,1,1),maxHp:5}];s.p[1].board=[unit(14,2),unit(18,3)];
 cast(s);A.equal(s.p[0].board[0].hp,5);A.equal(s.p[1].board.length,0);A.equal(s.p[0].mana,2);drain(s);A.equal(s.pending.length,0);
}
console.log('Card expansion: 30 IDs, R1/R2, 3 legal starters, Rush upgrade, draws/deckout, copy cap, intimidate vs guard/spells, targeted destroy, persistent buff, turn heal and full wipe passed.');
