'use strict';
// Deterministic smoke/diagnostic experiment, not a claim about human balance.
const E=require('./engine'), assert=require('node:assert/strict');
const names=['灰の炉','月の鐘楼','葬鐘の回廊'];
const rng=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32;};
const N=Number(process.env.SEEDS||24);
const results=names.map(name=>({name,games:0,wins:0,turns:0,startHand:0,endHand:0,additionalDraws:0,emptyEnd:0}));
const pairings=Array.from({length:3},()=>Array.from({length:3},()=>({wins:0,games:0})));
let total=0,firstWins=0,turnSum=0,deckOuts=0,unresolved=0;
for(let a=0;a<3;a++)for(let b=a;b<3;b++)for(let seed=0;seed<N;seed++)for(const first of [0,1]){
 const r=rng(12345+seed*7919), ids=[a,b],s=E.create(E.starter(names[a]),E.starter(names[b]),first,r);s.history=[];
 assert.ok(E.setLeaderClasses(s,ids));
 for(let i=0;i<2;i++)E.mulligan(s,i,s.p[i].hand.map((id,j)=>[E.C[id],j]).filter(([c])=>!c.h||c.c>=4).slice(0,2).map(([,j])=>j),r);
 for(let t=0;t<60&&s.win===null;t++){
  const i=s.cur,p=s.p[i],metric=results[ids[i]],startDraw=s.p.map(q=>q.draw.length);
  metric.turns++;metric.startHand+=p.hand.length;
  let steps=0;
  while(s.win===null&&steps++<70){
   const ac=E.pick(s);if(!ac)break;
   assert.ok(E.use(s,ac),'CPU illegal move');E.drain(s);assert.ok(s.win!==null||!s.pending.length);
  }
  assert.ok(steps<70,'turn action cap');
  metric.endHand+=p.hand.length;metric.emptyEnd+=p.hand.length===0?1:0;
  for(let j=0;j<2;j++)results[ids[j]].additionalDraws+=startDraw[j]-s.p[j].draw.length;
  if(s.win===null){const before=s.p.map(q=>q.draw.length),next=1-s.cur;assert.ok(E.end(s));E.drain(s);
   for(let j=0;j<2;j++)results[ids[j]].additionalDraws+=before[j]-s.p[j].draw.length-(j===next&&before[j]>0?1:0);
  }
 }
 total++;firstWins+=s.win===first?1:0;turnSum+=s.t+1;
 if(s.win===null)unresolved++;
 if(s.log.some(x=>x.includes('山札切れ')))deckOuts++;
 for(let i=0;i<2;i++){
  const n=ids[i],m=ids[1-i];results[n].games++;results[n].wins+=s.win===i?1:0;
  pairings[n][m].games++;pairings[n][m].wins+=s.win===i?1:0;
 }
}
assert.equal(unresolved,0,'all simulated matches must end');
console.log(JSON.stringify({total,firstWins,unresolved,deckOuts,avgTurns:turnSum/total,
 decks:results.map(x=>({...x,winRate:x.wins/x.games,meanOpeningHand:x.startHand/x.turns,meanEndingHand:x.endHand/x.turns,meanNonTurnDraw:x.additionalDraws/x.games,emptyEndRate:x.emptyEnd/x.turns})),pairings},null,2));
