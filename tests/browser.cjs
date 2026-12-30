'use strict';
// Run on a file:// copy, offline. Read the actual display and draw results without altering the model.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),pw=require('playwright-core');
const filename=path.resolve(__dirname,'../index.html');
const url=pathToFileURL(filename).href;
const exec=[process.env.CHROME,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&fs.existsSync(p));
const windows=[[320,615],[344,760],[360,740],[375,812],[390,844],[414,896],[480,818],[585,760],[635,820],[636,840],[720,960],[768,1024],[820,915],[852,393],[960,720],[961,695],[1024,768],[1120,705],[1240,690],[1280,720],[1366,768],[1440,900],[1600,920],[1920,1080],[2560,1440]];
const close=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<tol,[a,b,tol].join(' '));
(async()=>{
 const browser=await pw.chromium.launch({headless:true,executablePath:exec});
 try{
  const page=await browser.newPage({offline:true,viewport:{width:1280,height:720},reducedMotion:'reduce'});
  const bugs=[],outside=[];
  page.on('pageerror',r=>bugs.push(r.message));
  page.on('request',r=>{if(/^https?:/i.test(r.url()))outside.push(r.url())});
  page.setDefaultTimeout(6500);
  await page.addInitScript(()=>{
    Object.defineProperty(window,'Trajectory',{configurable:true,set(to){
      const draw=to.Display.prototype.draw;
      to.Display.prototype.draw=function(scene,opts){
        const result=draw.call(this,scene,opts);
        if(result){window.frameSample={scene,opts,result,now:document.timeline.currentTime};window.paintCount=(window.paintCount||0)+1}
        return result;
      };
      Object.defineProperty(window,'Trajectory',{value:to,configurable:true})
    }});
  });
  const open=async(hash='')=>{await page.goto(url+hash);await page.waitForFunction(()=>!!window.frameSample)};
  const q=s=>page.locator(s),click=s=>q(s).click();
  const flush=async()=>page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(0)))));
  const input=async(id,v)=>{await q('#'+id).evaluate((el,val)=>{el.value=val;el.dispatchEvent(new Event('input',{bubbles:true}))},v);await flush()};
  const mode=async name=>{await click('[data-mode="'+name+'"]');await flush()};
  const read=async()=>page.evaluate(()=>{
   const {scene:g,opts,result:{V,items,ghost,labels}}=window.frameSample;
   const m=g.a;return {p:m.p,mode:g.mode,force:m.force,t:opts.t,scale:V.scale,rpx:(m.radius||0)*V.scale,ghost:ghost&&ghost.V.scale,
    duration:g.duration,ratio:g.b&&g.b.period/m.period,camera:opts.rot,vel:m.at(0).vel,
    values:items.map(item=>({xy:item.pos,arrows:item.vectors,axis:item.s.axis,vel:item.s.vel,mag:item.m.force})),labels:labels.map(t=>t.s)}
  });
  const widthCheck=()=>page.evaluate(()=>{
   const offenders=[];
   for(const el of document.querySelectorAll('header,header h1,header button,#stage,.stageInfo,.views,.transport,#cycle,.sketch,#arcTrack,.choice button,.metric,.inc,.inc output,aside,#toggles,.blockTitle,.duelTitle,.duo')){
    const r=el.getBoundingClientRect();if(!r.width||!r.height)continue;
    if(r.left< -1||r.right>innerWidth+1||el.scrollWidth>el.clientWidth+2)offenders.push([el.id||el.className||el.tagName,Math.round(r.left),Math.round(r.right),el.scrollWidth,el.clientWidth]);
   }
   const l=document.querySelector('.stageInfo').getBoundingClientRect(),r=document.querySelector('.views').getBoundingClientRect();
   if(l.right>r.left)offenders.push(['info/view',Math.round(l.right-r.left)]);
   if(document.documentElement.scrollWidth>innerWidth)offenders.push(['page',document.documentElement.scrollWidth,innerWidth]);
   return offenders;
  });
  await open();
  assert.deepEqual(await page.evaluate(()=>{const a=[...document.querySelectorAll('[id]')].map(el=>el.id);return a.filter((x,i)=>a.indexOf(x)!==i)}),[]);
  const layout=[];
  for(const name of ['helix','pair']){
   await mode(name);
   if(name==='pair')await q('#test').selectOption('field');
   for(const [width,height] of windows){
    await page.setViewportSize({width,height});await flush();
    const failures=await widthCheck();
    if(failures.length)layout.push({name,width,height,failures});
   }
  }
  console.log('Screen tests:',windows.length*2,'bad cases:',JSON.stringify(layout));
  await page.setViewportSize({width:1366,height:768});await click('#reset');await mode('circle');await click('#start');await flush();
  const origin=await read();
  await input('field',.4);
  const strong=await read();
  close(strong.rpx/origin.rpx,.5);close(strong.force/origin.force,2);close(strong.duration/origin.duration,.5);
  const forceArrow=sample=>sample.values[0].arrows.find(v=>v.type==='f');
  close(forceArrow(origin).length,forceArrow(strong).length);close(strong.ghost,strong.scale);
  assert.ok(await q('#history').isVisible()&&(await q('#change').innerText()).includes('磁力 ×2'));
  await click('#dismissRef');await flush();assert.ok(await q('#history').isHidden());
  await click('#scaleLock');await flush();const locked=await read();
  await input('speed',250);const held=await read();close(held.scale,locked.scale);
  await click('#fit');await flush();assert.equal(await q('#scaleLock').getAttribute('aria-pressed'),'false');
  await click('#reset');await input('angle',12);const narrow=await read();
  close(narrow.force*1e15,3.33099,.003);assert.ok(forceArrow(narrow).length>36);
  assert.equal(await q('#orthogonal').isEnabled(),true);
  await click('[data-bz="1"]');await flush();
  const reversed=await read();assert.equal(reversed.p.angle,168);
  reversed.vel.forEach((n,i)=>close(n,narrow.vel[i],1e-7));
  await click('[data-pol="-1"]');await flush();const flipped=await read();
  close(forceArrow(flipped).world[1],-forceArrow(reversed).world[1],1e-24);
  await click('#reset');await mode('circle');await click('#start');await flush();
  const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
  for(const sign of [1,-1])for(const bz of [-1,1]){
   await click('[data-pol="'+sign+'"]');await click('[data-bz="'+bz+'"]');await flush();
   const s=await read(),f=forceArrow(s);assert.equal(Math.sign(f.end[1]-f.y),sign*bz);
   close(dot(s.values[0].vel,f.world)/s.force/500000,0);
  }
  for(const angle of [0,180]){
   await input('angle',angle);const s=await read();assert.equal(s.force,0);assert.equal(forceArrow(s),undefined);
   assert.ok(await q('#orthogonal').isHidden());await click('#toFront');await flush();
   assert.equal((await read()).values[0].arrows[0].symbol,true);
   await click('#toSide');await flush();assert.ok((await read()).values[0].arrows[0].length>24)
  }
  await input('field',0);await input('angle',90);
  assert.equal((await read()).mode,'line');assert.equal((await read()).force,0);
  assert.equal(await q('#magInfo').innerText(),'无磁场　0 T');
  await click('#reset');
  console.log('Field ×2 and angle 12° (original issues):',origin.rpx,strong.rpx,origin.force*1e15,strong.force*1e15,forceArrow(origin).length,forceArrow(strong).length,narrow.force*1e15);
  // Sample actual pixels inside both arrows at 3 distances from the charge.
  const cameraTest=()=>page.evaluate(()=>{
   const {result:{items,V,k}}=window.frameSample,p=items[0].pos,c=document.querySelector('#space'),g=c.getContext('2d');
   const rx=c.width/V.w,ry=c.height/V.h;
   const inspect=(x,y,kind)=>{
    const px=g.getImageData(Math.round(rx*x)-2,Math.round(ry*y)-2,5,5).data;let high=0;
    for(let i=0;i<px.length;i+=4){
      const [r,g,b]=px.slice(i,i+3);if(kind?(r>170&&r-b>58&&r-g>18):(g>150&&g-r>41&&g-b>16))high++
    }
    return high;
   };
   const hits=[.55,.67,.78].flatMap(z=>[inspect(p[0]+z*82*k,p[1],0),inspect(p[0],p[1]-z*62*k,1)]);
   return {hits,xy:p,ends:items[0].vectors.map(v=>v.end),basis:window.frameSample.opts.rot};
  });
  let checks=0;
  for(const [sign,bz,angle,phase] of [[1,-1,12,6100],[-1,-1,90,900],[1,1,120,6500],[-1,1,168,3700],[1,-1,65,2400],[1,1,1,3750],[-1,-1,179,5022],[1,-1,89,1450]]){
   await click('[data-pol="'+sign+'"]');await click('[data-bz="'+bz+'"]');
   await input('angle',angle);await input('scrub',phase);
   const old=await read();await click('#orthogonal');await flush();
   const cur=await read();assert.equal(cur.t,old.t);
   const capture=await cameraTest(),pt=capture.xy;
   close(capture.ends[0][1],pt[1]);close(capture.ends[1][0],pt[0]);assert.ok(capture.hits.every(n=>n>=1),JSON.stringify(capture));
   await click('#orthogonal');await flush();const after=await read();after.camera.forEach((val,i)=>close(val,old.camera[i]));
   checks++;
  }
  console.log('Pixel reads of the velocity and force arrows:',checks*6);
  await click('#reset');await mode('pair');
  for(const [name,ratio]of [['velocity',1],['sign',1],['field',.5],['mass',2]]){
    await q('#test').selectOption(name);await click('#start');await flush();
    const a=await read();close(a.ratio,ratio);
    if(name!=='velocity')assert.deepEqual(a.values[0].xy,a.values[1].xy);
    await q('#rate').selectOption('10');await click('#cycle');
    await q('#notice').waitFor({state:'visible'});
    const b=await read();close(b.t,b.duration,1e-16);assert.equal(await q('#play').getAttribute('aria-label'),'播放');
  }
  await click('#reset');await mode('helix');
  await click('#toFront');await flush();assert.equal(await q('[data-camera=front]').getAttribute('aria-pressed'),'true');
  await click('#toSide');await flush();assert.equal(await q('[data-camera=side]').getAttribute('aria-pressed'),'true');
  await click('#decompose');assert.ok(await q('#principles').isVisible());
  assert.equal(await q('.equations svg').count(),7);
  await page.keyboard.press('Escape');
  await click('#reset');const rect=await q('#space').boundingBox();
  await page.mouse.move(rect.x+205,rect.y+100);await page.mouse.down();await page.mouse.move(rect.x+352,rect.y+149,{steps:5});await page.mouse.up();await flush();
  assert.ok(Math.abs((await read()).camera[2]+.42)>.4);
  await click('#learn');await click('#closeGuide');assert.ok(await q('#principles').isHidden());
  await click('#reset');await click('#start');
  for(const which of ['velocity','force','field','ruler','path'])await click('[data-layer="'+which+'"]');
  await flush();assert.equal((await read()).values[0].arrows.length,0);
  await click('#reset');
  if(await q('#fullscreen').isVisible()){
   await click('#fullscreen');await page.waitForFunction(()=>!!document.fullscreenElement);
   await click('#fullscreen');await page.waitForFunction(()=>!document.fullscreenElement)
  }
  // Wall time is mapped to one physical clock even where the original display clamped it.
  for(const field of [.01,.8]){
   await mode('circle');await input('field',field);await click('#start');await click('#play');
   await page.waitForFunction(()=>window.frameSample.opts.t>1.5e-8);
   const k=await page.evaluate(()=>[frameSample.now,frameSample.opts.t]);
   await page.waitForFunction(time=>frameSample.now-time>615,k[0]);
   const after=await page.evaluate(()=>[frameSample.now,frameSample.opts.t]);
   close((after[1]-k[1])*1e9/(after[0]-k[0])*1000,100,.16);
   await click('#play');
  }
  await click('#reset'); await mode('circle');await input('field',.80);
  await q('#rate').selectOption('10');await flush();assert.ok(await q('#slow').isVisible());
  await click('#slow');await flush();assert.ok(await q('#slow').isHidden());
  await click('#reset');
  // Run a real UI tap in the browser's touch emulator. Ensure the sticky area
  // and the measurement readouts are visible when the slider is in use.
  const tel=await browser.newPage({offline:true,reducedMotion:'reduce',isMobile:true,hasTouch:true,
    viewport:{width:390,height:844},deviceScaleFactor:2});
  await tel.goto(url+'#circle');await tel.waitForFunction(()=>document.getElementById('elapsed').textContent!=='');
  await tel.evaluate(()=>window.scrollTo(0,document.querySelector('#field').getBoundingClientRect().top+scrollY-550));
  const sliderBox=await tel.locator('#field').boundingBox();
  await tel.touchscreen.tap(sliderBox.x+sliderBox.width*.62,sliderBox.y+sliderBox.height*.5);
  await tel.waitForFunction(()=>!document.getElementById('history').hidden);
  assert.ok(await tel.evaluate(()=>{
     const scene=document.querySelector('#space').getBoundingClientRect(),m=document.querySelector('#metrics').getBoundingClientRect();
     return scene.top>=-1&&scene.bottom<=m.top&&m.bottom<innerHeight&&Number(document.getElementById('field').value)>.4
  }));
  await tel.close();console.log('PASS fast rotation prompt, touch simulation, pinned measurements.');
  assert.deepEqual(bugs,[]);assert.deepEqual(outside,[]);assert.deepEqual(layout,[]);
  console.log('PASS 25 viewport sizes, 4 paired runs, wall clock, layers, signs, camera, controls, guide. No outside requests.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
