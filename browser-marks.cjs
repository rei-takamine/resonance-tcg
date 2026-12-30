'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const url=process.env.GAME_URL||pathToFileURL(path.join(__dirname,'dist',`Resonance-TCG-${process.env.GAME_VERSION||'v0.17'}.html`)).href;
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
 try {
  for(const cur of (process.env.ONLY_TURN===undefined?[0,1]:[Number(process.env.ONLY_TURN)]))for(const keep of [false,true]){
   const p=await b.newPage({viewport:{width:1280,height:950}});
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.goto(url);await p.locator('#challengeSpend').click();
   await p.evaluate(cur=>{
    scene.trial=false;scene.cur=cur;scene.t=8;scene.pending=[];scene.win=null;scene.uid=20;
    Object.assign(scene.p[0],{hp:20,board:[{id:3,uid:11,hp:1,ready:true,buff:0}],echo:'B',hand:[],coin:false});
    Object.assign(scene.p[1],{hp:20,board:[{id:1,uid:12,hp:1,ready:true,buff:0}],echo:'F',hand:[],coin:false});
    pump();
   },cur);
   if(cur===0){
    // Real mouse input through the attack affordance, not a direct use() invocation.
    const from=p.locator('[data-uid="11"]'),to=p.locator('[data-uid="12"]');
    const a=await from.boundingBox(),z=await to.boundingBox();
    await p.mouse.move(a.x+a.width/2,a.y+a.height/2);await p.mouse.down();
    await p.mouse.move(z.x+z.width/2,z.y+z.height/2,{steps:10});await p.mouse.up();
   }
   await p.getByRole('button',{name:keep?'新しい印を取らない':/鐘 → 火に上書き/}).click({timeout:3000});
   await p.waitForTimeout(800);
   const got=await p.evaluate(()=>({cur:scene.cur,pending:scene.pending.length,disabled:document.querySelector('#end').disabled,echo:scene.p[0].echo,boards:scene.p.map(x=>x.board.length)}));
   console.log('turn',cur,'keep',keep,got);
   assert.equal(got.pending,0,'CPU-owned choice must be drained after human chooses');
   assert.equal(got.cur,0,'player must regain or retain their turn');
   assert.equal(got.disabled,false,'end turn must be clickable');
   assert.equal(got.echo,keep?'B':'F');assert.deepEqual(got.boards,[0,0]);assert.deepEqual(errors,[]);
   await p.locator('#end').click();
   await p.waitForFunction(()=>scene.cur===0&&!scene.pending.length&&!document.querySelector('#end').disabled);
   await p.close();
  }
  if(process.env.ONLY_TURN===undefined){
   const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.goto(url);await p.locator('#challengeSpend').tap();
   // Empty and same-mark fixed deaths must not produce choice UI on mobile.
   for(const old of ['', 'F']){
    await p.evaluate(old=>{
     scene.trial=false;scene.cur=0;scene.win=null;scene.pending=[];scene.p[0].echo=old;
     scene.p[0].board=[{id:0,uid:11,hp:1,ready:true,buff:0}];
     scene.p[1].board=[{id:12,uid:12,hp:2,ready:false,buff:0}];
     scene.uid=20;pump();
    },old);
    await p.locator('[data-uid="11"]').tap();
    await p.locator('[data-uid="12"]').tap();
    assert.equal(await p.evaluate(()=>scene.p[0].echo),'F');
    assert.equal(await p.locator('#choices button').count(),0);
    assert.equal(await p.locator('#end').isEnabled(),true);
   }
   // Flexible Fire/Bell acquisition still offers alternatives, no discard.
   await p.evaluate(()=>{
    scene.p[0].echo='';scene.pending=[{i:0,mark:'X',name:'終鐘の翼竜'}];pump();
   });
   assert.equal(await p.locator('#choices button').count(),2);
   assert.equal(await p.getByRole('button',{name:'印を取らない'}).count(),0);
   await p.getByRole('button',{name:'鐘の印を保存'}).tap();
   assert.equal(await p.evaluate(()=>scene.p[0].echo),'B');
   assert.equal(await p.locator('#end').isEnabled(),true);
   assert.deepEqual(errors,[]);await p.close();
  }
  console.log('Both own-turn and enemy-turn queued marks resume through actual UI selections; mobile auto-gain and flexible choice pass.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
