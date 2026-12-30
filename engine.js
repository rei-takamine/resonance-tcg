const {C,LEADERS,markName,effects}=typeof module!=='undefined'?require('./cards'):CARD_DATA;
const hasTag=(c,t)=>c.tag.includes(t);
const tagLabel=c=>[['r','速攻'],['g','守護'],['v','威圧']].filter(([t])=>hasTag(c,t)).map(([,n])=>n).join('・');
const attackStat=u=>C[u.id].a+(u.atkBonus??0)+(u.buff??0);
function label(i){let c=C[i];return [tagLabel(c),hasTag(c,'v')?'威圧：守護を無視し、敵の攻撃対象にならない。呪文は有効。':'',c.mark?'死亡：'+markName[c.mark]+'の印。':'',effects[c.fx]||''].filter(Boolean).join(' ');}
const STARTERS={
 '灰の炉':[0,1,2,5,7,9,20,21,22,23],
 '月の鐘楼':[10,12,13,14,16,17,19,24,25,27],
 '葬鐘の回廊':[10,11,12,15,19,24,25,26,28,29]
};
const starter=set=>(STARTERS[set]??[]).flatMap(i=>[i,i]);
// R1 freezes the first 20 card IDs and remains loadable. R2 appends new IDs.
function codeDeck(counts){
 if(!Array.isArray(counts)||![20,C.length].includes(counts.length)||Array.from(counts).some(n=>!Number.isInteger(n)||n<0||n>2)||counts.reduce((a,b)=>a+b,0)!==20)return null;
 if(counts.length===20||counts.slice(20).every(n=>n===0))return 'R1-'+counts.slice(0,20).join('');
 return 'R2-'+counts.join('');
}
function deckFromCode(text){
 if(typeof text!=='string')return null;
 const s=text.trim().toUpperCase();
 if(!/^R1-[012]{20}$/.test(s)&&!(s.startsWith('R2-')&&s.length===C.length+3&&/^[012]+$/.test(s.slice(3))))return null;
 const counts=[...s.slice(3)].map(Number);
 return codeDeck(counts)?counts:null;
}
const cap=x=>Math.min(20,x);
function shuffled(a,r=Math.random){let b=[...a];for(let i=b.length-1;i>0;i--){let j=Math.floor(r()*(i+1));[b[i],b[j]]=[b[j],b[i]];}return b;}
function create(d0,d1,first,r=Math.random){
 const s={first,t:0,cur:first,uid:0,p:[d0,d1].map((d,i)=>({hp:20,draw:shuffled(d,r),hand:[],board:[],echo:'',coin:i!==first,mana:0,max:0,leaderClass:null,leaderUsed:false,rushHand:null})),win:null,log:[],pending:[]};
 for(const p of s.p)p.hand=p.draw.splice(0,3);turnStart(s);return s;
}
function setLeaderClasses(s,classes){
 if(!s||s.trial||s.t!==0||!Array.isArray(classes)||classes.length!==2
    ||[0,1].some(i=>classes[i]!==null&&(!Number.isInteger(classes[i])||!LEADERS[classes[i]]))
    ||s.p.some(p=>p.leaderUsed))return false;
 for(let i=0;i<2;i++)s.p[i].leaderClass=classes[i];
 return true;
}
function rushTargets(p,mana=p.mana){
 if(p.board.length>=5)return [];
 return p.hand.flatMap((id,h)=>{
  const c=C[id];
  return c.h&&!hasTag(c,'r')&&c.c+LEADERS[0].cost<=mana?[h]:[];
 });
}
function leaderUnavailable(s,i=s.cur){
 const p=s.p[i],type=p.leaderClass,leader=LEADERS[type];
 if(s.trial||!leader)return 'この対戦では使用できません';
 if(p.leaderUsed)return 'この対戦では使用済み';
 if(s.win!==null||s.cur!==i)return '自分のターンに使用できます';
 if(s.pending.length)return '残響の印を先に選択';
 if(s.t<4)return '第3ラウンドから使用可能';
 if(p.mana<leader.cost)return '必要マナ：'+leader.cost;
 if(type===0&&!rushTargets(p).length)return p.board.length>=5?'自分の場が満員です':'今ターンに召喚できる速攻なしのユニットがありません';
 if(type===1&&!p.board.length)return '自分の場にユニットがいません';
 if(type===2&&p.hp>=20&&!(p.echo==='B'&&p.draw.length))return '回復もドローもできません';
 return null;
}
function leaderActions(s,i){
 if(leaderUnavailable(s,i))return [];
 return s.p[i].leaderClass===0?rushTargets(s.p[i]).map(h=>({k:'leader',h})):[{k:'leader'}];
}
function mulligan(s,i,indices,r=Math.random){
 if(s.t!==0||s.mull?.[i]||!Array.isArray(indices)||indices.length>2||new Set(indices).size!==indices.length||indices.some(j=>!Number.isInteger(j)||j<0||j>=s.p[i].hand.length))return false;
 s.mull??=[false,false];s.mull[i]=true;
 const p=s.p[i], pocket=p.hand.filter((_,j)=>indices.includes(j));
 if(pocket.length){p.hand=p.hand.filter((_,j)=>!indices.includes(j));p.draw=shuffled([...p.draw,...pocket],r);p.hand.push(...p.draw.splice(0,pocket.length));}
 return true;
}
function who(s,i){return s.local?'P'+(i+1):(i?'CPU':'あなた');}
function log(s,x){
 s.log.unshift(x);s.log=s.log.slice(0,48);
 if(s.history)s.history.push('[R'+(1+Math.floor(s.t/2))+'・'+who(s,s.cur)+'] '+x);
}
function draw(s,i){let p=s.p[i];if(!p.draw.length){s.win=1-i;log(s,who(s,i)+'の山札切れ。');}else p.hand.push(p.draw.shift());}
function extraDraw(s,i,n,source){
 let drawn=0;for(let j=0;j<n&&s.win===null;j++){const before=s.p[i].hand.length;draw(s,i);drawn+=s.p[i].hand.length-before;}
 if(drawn)log(s,who(s,i)+'：'+source+'で'+drawn+'枚引いた。');
}
function turnStart(s){
 const p=s.p[s.cur];p.max=Math.min(10,p.max+1);p.mana=p.max;p.board.forEach(x=>x.ready=true);
 for(const u of p.board)if(C[u.id].fx==='story'&&p.hp<20){const hp=p.hp;p.hp=cap(p.hp+2);log(s,C[u.id].name+'：リーダーを'+(p.hp-hp)+'回復。');}
 if(s.t)draw(s,s.cur);
}
function end(s){if(s.win!==null||s.pending.length)return false;if(s.trial==='spend'&&s.cur===0){s.win=1;log(s,'課題B：このターン中に敵リーダーを倒せませんでした。');return true;}if(s.trial==='reclaim'&&s.cur===0){s.win=1;log(s,'課題：体力を5まで回復できませんでした。');return true;}if(s.trial&&s.cur===0&&s.t>=9){s.win=1;log(s,'課題：次の自ターン終了までに決着できませんでした。');return true;}s.p[s.cur].board.forEach(x=>x.buff=0);s.p[s.cur].rushHand=null;s.cur=1-s.cur;s.t++;turnStart(s);return true;}
function dead(s){ for(let i=0;i<2;i++){let p=s.p[i];for(const u of p.board)if(u.hp<=0&&C[u.id].mark)s.pending.push({i,mark:C[u.id].mark,name:C[u.id].name});p.board=p.board.filter(x=>x.hp>0);}resolveAutomaticMarks(s);}
function challenge(mode="save"){
 const s=create(starter('灰の炉'),starter('月の鐘楼'),1,()=>.9);
 s.cur=0;s.t=7;s.uid=2;s.trial=true;s.log=['課題：次の自分のターン終了までに敵の体力4を削り切る。敵の次の手は、火の粉→門番。'];
 Object.assign(s.p[0],{hp:9,hand:[2,8],draw:[9,4,5],mana:2,max:4,echo:'F',coin:false,board:[{id:1,uid:1,hp:1,ready:true,buff:0}]});
 Object.assign(s.p[1],{hp:4,hand:[15,12],draw:[19,18,11],mana:0,max:4,echo:'',coin:false,board:[{id:12,uid:2,hp:1,ready:false,buff:0}]});
 if(mode==='spend'){
   const unit=(id,uid,hp,ready=false)=>({id,uid,hp,ready,buff:0});
   s.uid=7;
   Object.assign(s.p[0],{hand:[2,7,15],mana:5,max:5,
     board:[unit(0,1,1,true),unit(3,2,1,true),unit(12,3,3,true)]});
   Object.assign(s.p[1],{hp:5,hand:[],board:[unit(12,4,1),unit(12,5,2),unit(16,6,2),unit(14,7,1)]});
 }
 if(mode==='reclaim'){
   Object.assign(s.p[0],{hp:1,hand:[13,6],draw:[10,16,18],mana:5,max:5,echo:'B',board:[{id:1,uid:1,hp:1,ready:true,buff:0}]});
   Object.assign(s.p[1],{hp:20,hand:[],board:[{id:1,uid:2,hp:1,ready:false,buff:0}]});
 }
 s.trial=mode;
 s.log=['課題「火を残すとき」：次の自ターン終了までに敵の体力'+s.p[1].hp+'を削り切る。敵の次の手は、火の粉→門番。'];
 if(mode==='spend')s.log=['課題B：このターン中に、敵リーダーの体力5を削り切る。'];
 if(mode==='reclaim')s.log=['課題C：このターン中に、あなたの体力を1から5まで回復する。'];
 return s;
}
// Resolve queued deaths in order. Only a genuine choice can stop the game.
// A flexible mark always offers Fire/Bell; when a fixed mark is identical or
// the slot is empty it is gained immediately, even during the opponent's turn.
function gainMark(s,d,which){
 const p=s.p[d.i],same=p.echo===which;
 p.echo=which;
 log(s,d.name+'から「'+markName[which]+'」の印を'+(same?'獲得（同じ印を維持）。':'保存。'));
}
function resolveAutomaticMarks(s){
 while(s.pending.length){
  const d=s.pending[0],p=s.p[d.i];
  if(d.mark==='X'||(p.echo&&p.echo!==d.mark))break;
  s.pending.shift();gainMark(s,d,d.mark);
 }
}
function markOptions(s){
 const d=s.pending[0];if(!d||s.win!==null)return [];
 if(d.mark==='X')return ['F','B'];
 const e=s.p[d.i].echo;
 return e&&e!==d.mark?[d.mark,'']:[];
}
function chooseMark(s,which){
 const d=s.pending[0];if(!d||!markOptions(s).includes(which))return false;
 s.pending.shift();
 if(which)gainMark(s,d,which);
 else log(s,who(s,d.i)+'：'+d.name+'の印は取らず、「'+markName[s.p[d.i].echo]+'」を維持。');
 resolveAutomaticMarks(s);return true;
}
function preferredMark(s){
 const d=s.pending[0];if(!d)return null;
 const p=s.p[d.i];
 return d.mark==='X'?(p.hp<=14?'B':'F'):p.echo==='F'&&d.mark==='B'&&p.hp>15?'':d.mark;
}
function echoOK(c,e){return e==='F'?['fire','bolt','arrow','echo','dispatch','pack','dragonRush'].includes(c.fx):e==='B'?['buff','priest','arrow','echo','scribe'].includes(c.fx):false;}
const fireTarget=c=>['fire','arrow','echo'].includes(c.fx);
const enemyTarget=c=>['pin','arrow','bolt','thread','seal'].includes(c.fx);
function actions(s,i=s.cur){
 if(s.win!==null||s.pending.length||i!==s.cur)return [];
 const p=s.p[i],q=s.p[1-i], en=q.board.map(x=>x.uid), ally=p.board.map(x=>x.uid);const attackable=q.board.filter(x=>!hasTag(C[x.id],'v')).map(x=>x.uid),guard=q.board.filter(x=>hasTag(C[x.id],'g')&&!hasTag(C[x.id],'v')).map(x=>x.uid), a=[];
 for(const x of p.board)if(x.ready)for(const target of guard.length&&!hasTag(C[x.id],'v')?guard:[-1,...attackable])a.push({k:'hit',uid:x.uid,target});
 p.hand.forEach((id,h)=>{
  const c=C[id];if(c.c>p.mana||(c.h&&p.board.length>=5))return;
  if(c.fx==='chorus'&&!p.board.length)return;
  if(c.fx==='prayer'&&!q.board.length&&!p.board.some(u=>u.hp<(u.maxHp??C[u.id].h)))return;
  const targets=enemyTarget(c)?en:c.fx==='buff'?ally:[-1];
  for(const target of targets){
   a.push({k:'play',h,target,e:'',et:-1});
   const e=p.echo;if(!echoOK(c,e)||(c.fx==='pack'&&p.board.length>=4))continue;
   const et=e==='F'&&fireTarget(c)?en:[-1];
   for(const z of et)a.push({k:'play',h,target,e,et:z});
  }
 });
 if(p.coin)a.push({k:'coin'});return a.concat(leaderActions(s,i));
}
function attackPreview(s,a){
 if(a.k!=='hit'||a.target<0)return null;
 const u=s.p[s.cur].board.find(x=>x.uid===a.uid),v=s.p[1-s.cur].board.find(x=>x.uid===a.target);
 if(!u||!v)return null;
 const mine=u.hp<=attackStat(v),theirs=v.hp<=attackStat(u);
 return {mine,theirs,myMark:mine?C[u.id].mark:'',theirMark:theirs?C[v.id].mark:''};
}
function use(s,ac,legal=actions(s)){
 if(!legal.some(a=>JSON.stringify(a)===JSON.stringify(ac)))return false;
 const i=s.cur,p=s.p[i],q=s.p[1-i], name=who(s,i);
 if(ac.k==='leader'){
  // The optional prefiltered legal list used by simulations may be stale; never re-use an ability.
  if(!leaderActions(s,i).some(a=>JSON.stringify(a)===JSON.stringify(ac)))return false;
  const type=p.leaderClass,leader=LEADERS[type];
  p.mana-=leader.cost;p.leaderUsed=true;
  if(type===0){
   p.rushHand=ac.h;
   log(s,name+'：'+leader.name+'。'+C[p.hand[ac.h]].name+'はこのターン速攻。');
  }else if(type===1){
   for(const u of p.board){u.maxHp=(u.maxHp??C[u.id].h)+1;u.hp++;}
   log(s,name+'：'+leader.name+'。味方'+p.board.length+'体の体力を1ずつ増やした。');
  }else{
   const health=p.hp;p.hp=cap(p.hp+2);
   const bellDraw=p.echo==='B'&&p.draw.length>0;
   if(bellDraw)draw(s,i);
   log(s,name+'：'+leader.name+'。'+(p.hp>health?(p.hp-health)+'回復。':'')+(bellDraw?'鐘を残して1枚引いた。':''));
  }
  return true;
 }
 if(ac.k==='coin'){p.coin=false;p.mana++;log(s,name+'：後攻コインを使用。');return true;}
 if(ac.k==='hit'){
  const u=p.board.find(x=>x.uid===ac.uid), dmg=attackStat(u);
  u.ready=false;
  if(ac.target===-1){q.hp-=dmg;log(s,C[u.id].name+' → リーダーに'+dmg+'点。');}
  else {const v=q.board.find(x=>x.uid===ac.target);v.hp-=dmg;u.hp-=attackStat(v);log(s,C[u.id].name+' ↔ '+C[v.id].name+'。');}
 }else{
  const rush=p.rushHand===ac.h;
  if(rush)p.rushHand=null;
  else if(Number.isInteger(p.rushHand)&&p.rushHand>ac.h)p.rushHand--;
  const id=p.hand.splice(ac.h,1)[0], c=C[id];p.mana-=c.c;
  if(ac.e)p.echo='';
  log(s,name+'：'+c.name+(ac.e?'（'+markName[ac.e]+'の共鳴）':'')+(rush?'（先駆の火：速攻）':'')+'。');
  if(c.h)p.board.push({id,uid:++s.uid,hp:c.h,ready:hasTag(c,'r')||rush||(c.fx==='dragonRush'&&ac.e==='F'),buff:0});
  const v=q.board.find(x=>x.uid===ac.target);
  if(c.fx==='buff')p.board.find(x=>x.uid===ac.target).buff+=2;
  if(c.fx==='pin')v.hp--;
  if(c.fx==='bolt')v.hp-=2;
  if(c.fx==='arrow')v.hp-=3;
  if(c.fx==='sweep')for(const u of [...p.board,...q.board])u.hp--;
  if(c.fx==='thread'){v.hp--;extraDraw(s,i,1,c.name);}
  if(c.fx==='sacrifice'){p.hp-=2;if(p.hp<=0){s.win=1-i;log(s,name+'のリーダーが倒れた。');}else extraDraw(s,i,2,c.name);}
  if(c.fx==='scribe')extraDraw(s,i,1,c.name);
  if(c.fx==='seal'){v.hp=0;log(s,C[v.id].name+'を破壊。');}
  if(c.fx==='chorus')for(const u of p.board){u.atkBonus=(u.atkBonus??0)+1;u.maxHp=(u.maxHp??C[u.id].h)+1;u.hp++;}
  if(c.fx==='prayer'){for(const u of q.board)u.hp=0;for(const u of p.board)u.hp=u.maxHp??C[u.id].h;}
  if(ac.e==='F'){
   if(c.fx==='bolt')q.hp--;
   else if(c.fx==='dispatch')extraDraw(s,i,2,c.name);
   else if(c.fx==='pack'){
    if(p.board.length<5){p.board.push({id,uid:++s.uid,hp:c.h,ready:hasTag(c,'r'),buff:0});log(s,c.name+'のコピーを召喚。');}
   }else if(fireTarget(c))q.board.find(x=>x.uid===ac.et).hp--;
  }
  if(ac.e==='B'){
   if(c.fx==='scribe')extraDraw(s,i,1,c.name+'の共鳴');
   else {p.hp=cap(p.hp+2);if(c.fx==='priest')extraDraw(s,i,1,c.name);}
  }
 }
 dead(s);if(q.hp<=0)s.win=i;if(s.trial==='reclaim'&&i===0&&p.hp>=5){s.win=0;log(s,'課題クリア：鐘を拾い直して4回復。');}return true;
}
function drain(s){resolveAutomaticMarks(s);while(s.win===null&&s.pending.length){if(!chooseMark(s,preferredMark(s)))throw new Error('Invalid queued mark');}}
function value(s,i){if(s.win!==null)return s.win===i?1e4:-1e4;const total=o=>o.hp*.48+Math.min(o.hp,8)*.18+o.hand.length*.43+Math.min(o.hand.length,4)*.21+(o.echo?.36:0)+o.board.reduce((v,u)=>v+attackStat(u)*.65+u.hp*.42+(hasTag(C[u.id],'g')?(o.hp<=10?.62:.36):0)+(hasTag(C[u.id],'v')?.5:0)+(C[u.id].fx==='story'?.45:0),0);return total(s.p[i])-total(s.p[1-i]);}
// Evaluate attack value after casting a Rush-marked unit; treating the ability
// as a one-step stat change would hide its benefit from the CPU.
function rushCastValue(b,i){
 const cast=value(b,i);
 let attack=cast;
 for(const h of actions(b,i).filter(x=>x.k==='hit'&&x.uid===b.uid)){
  const z=structuredClone(b);use(z,h,[h]);drain(z);
  attack=Math.max(attack,value(z,i));
 }
 return {cast,attack};
}
function pick(s,allow=()=>true){const i=s.cur,p=s.p[i],a=actions(s).filter(allow);
 if(s.trial&&i===1)return a.find(x=>x.k==='play'&&p.hand[x.h]===15)||a.find(x=>x.k==='play'&&p.hand[x.h]===12)||null;
 const base=value(s,i);let best=null,score=base+.015;
 for(const x of a){
  if(x.k==='coin'&&!p.hand.some(id=>C[id].c===p.mana+1))continue;
  const b=structuredClone(s);use(b,x,[x]);drain(b);
  let z=value(b,i)+(x.k==='coin'?.1:0)-(x.e?.02:0);
  if(x.k==='leader'){
   if(p.leaderClass===0){
    z=-Infinity;
    for(const cast of actions(b,i).filter(q=>q.k==='play'&&q.h===x.h)){
     const t=structuredClone(b);use(t,cast,[cast]);drain(t);
     const v=rushCastValue(t,i);
     if(v.attack>v.cast+.27)z=Math.max(z,v.attack-.10);
    }
   }else if(p.leaderClass===1){
    z-=p.board.length===1?.55:.10;
   }else{
    z-=(p.hp>=18&&p.echo!=='B')?.56:.24;
   }
  }else if(x.k==='play'&&(x.h===p.rushHand||hasTag(C[p.hand[x.h]],'r')||(C[p.hand[x.h]].fx==='dragonRush'&&x.e==='F'))){
   z=Math.max(z,rushCastValue(b,i).attack-.03);
  }
  if(x.k==='play'&&C[p.hand[x.h]].fx==='sacrifice'&&b.win===null&&p.hp>5&&p.hand.length<=4&&p.draw.length>=2)z+=.48;
  if(z>score){score=z;best=x;}
 }
 return best;
}
if(typeof module!=='undefined')module.exports={C,LEADERS,hasTag,tagLabel,attackStat,setLeaderClasses,leaderUnavailable,starter,create,end,actions,use,chooseMark,markOptions,resolveAutomaticMarks,preferredMark,drain,pick,label,mulligan,challenge,codeDeck,deckFromCode,attackPreview};

