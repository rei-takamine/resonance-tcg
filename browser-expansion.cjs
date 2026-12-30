'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const file=process.env.GAME_URL||pathToFileURL(path.join(__dirname,'docs/index.html')).href;
const hand=(p,i)=>p.locator('#hand [data-hand-index="'+i+'"]');
const own=p=>p.locator('.own .lineup');
const unit=(p,uid)=>p.locator('[data-uid="'+uid+'"]');
async function drag(p,from,to){
 const a=await from.boundingBox(),b=await to.boundingBox();assert.ok(a&&b);
 await p.mouse.move(a.x+a.width/2,a.y+a.height/2);await p.mouse.down();
 await p.mouse.move(b.x+b.width/2,b.y+b.height/2,{steps:10});await p.mouse.up();
}
async function reset(p,id,echo=''){
 await p.evaluate(([id,echo])=>{
   const u=(id,uid,hp=C[id].h)=>({id,uid,hp,ready:true,buff:0});
   scene.cur=0;scene.t=4;scene.uid=30;scene.win=null;scene.pending=[];scene.trial=false;
   viewer=0;select=null;scene.autoEcho=[true,false];
   Object.assign(scene.p[0],{hp:16,board:[],hand:[id],draw:[10,12,15,18,19,0,1,2],mana:10,max:10,echo,coin:false});
   Object.assign(scene.p[1],{hp:16,board:[],hand:[],draw:[0,1,2],mana:0,max:1,echo:'',coin:false});
   drawView();
 },[id,echo]);
}
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  const p=await browser.newPage({viewport:{width:1280,height:950}}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));await p.goto(file);
  await p.locator('[data-starter="灰の炉"]').click();await p.locator('#deckcount').click();
  assert.equal(await p.locator('.deck-row').count(),30);
  await p.locator('#makeCode').click();assert.match(await p.locator('#deckCode').inputValue(),/^R2-[012]{30}$/);
  const old='R1-'+'2'.repeat(10)+'0'.repeat(10);
  await p.locator('#deckCode').fill(old);await p.locator('#loadCode').click();
  assert.equal(await p.evaluate(()=>deckCount.slice(20).reduce((a,b)=>a+b,0)),0);
  await p.locator('[data-starter="灰の炉"]').click();await p.locator('#start').click();await p.locator('#keep').click();
  await reset(p,20,'F');await drag(p,hand(p,0),own(p));
  assert.equal(await p.evaluate(()=>scene.p[0].hand.length),2);
  await reset(p,22,'F');await drag(p,hand(p,0),own(p));
  assert.equal(await p.evaluate(()=>scene.p[0].board.length),2);
  await reset(p,23);await p.evaluate(()=>{scene.p[1].board=[{id:12,uid:1,hp:3,ready:true,buff:0}];drawView();});await drag(p,hand(p,0),own(p));
  await drag(p,unit(p,31),p.locator('.enemy .leader'));
  assert.equal(await p.evaluate(()=>scene.p[1].hp),12); // Guard bypass
  await reset(p,26);await p.evaluate(()=>{scene.p[1].board=[{id:23,uid:1,hp:1,ready:true,buff:0}];drawView();});
  await drag(p,hand(p,0),unit(p,1));assert.equal(await p.evaluate(()=>scene.p[1].board.length),0);
  await reset(p,27);await p.evaluate(()=>{scene.p[0].board=[{id:10,uid:1,hp:1,ready:true,buff:0}];drawView();});
  await drag(p,hand(p,0),own(p));assert.equal(await unit(p,1).locator('.atk').textContent(),'⚔ 2');assert.equal(await unit(p,1).locator('.hp').textContent(),'♥ 2');
  assert.deepEqual(errors,[]);await p.close();
  // Larger draws remain operable on a compact touch viewport, all cards stay in bounds.
  const m=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  m.on('pageerror',e=>errors.push(e.message));await m.goto(file);await m.locator('[data-starter="灰の炉"]').tap();
  await m.locator('#start').tap();await m.locator('#keep').tap();await reset(m,21);
  await m.evaluate(()=>{scene.p[0].hand=[20,21,22,23,24,25,26];drawView();});
  assert.equal(await m.locator('#hand .hand-card').count(),7);
  assert.ok(await m.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&[...document.querySelectorAll('#hand .hand-card')].every(e=>{const b=e.getBoundingClientRect();return b.left>=-1&&b.right<=innerWidth+1;})));
  await hand(m,6).tap(); // meaningful selection at edge of fan
  assert.ok(await m.evaluate(()=>document.querySelector('#inspectName').textContent==='封鐘'));
  await m.close();assert.deepEqual(errors,[]);
  console.log('Browser expansion: 30-card editor, legacy/R2 sharing, new artwork and drag plays, Fire draw/copy, guard bypass, spell answer, permanent displayed stats, seven-card touch fan passed.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1;});
