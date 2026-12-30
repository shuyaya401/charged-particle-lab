'use strict';
// Probe complete trajectories against the measured canvas controls. For points
// near a control, check the final arrowheads returned by the real browser draw.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),pw=require('playwright-core');
const file=path.resolve(__dirname,'../index.html');
const exec=[process.env.CHROME,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>p&&fs.existsSync(p));
(async()=>{
 const b=await pw.chromium.launch({executablePath:exec,headless:true});
 try{
  const url=pathToFileURL(file).href;
  const p=await b.newPage({reducedMotion:'reduce',offline:true});
  await p.addInitScript(()=>{
    Object.defineProperty(window,'Trajectory',{set(to){
      const draw=to.Display.prototype.draw;
      to.Display.prototype.draw=function(...args){window.latest=draw.call(this,...args);return latest};
      Object.defineProperty(window,'Trajectory',{value:to})
    },configurable:true});
  });
  await p.goto(url);await p.waitForFunction(()=>!!window.latest);
  const sizes=[[320,640],[390,844],[480,910],[630,800],[768,1024],[940,800],[1024,640],[1280,720],[1366,768],[1440,900],[1920,1080]];
  let total=0,rechecked=0,smallest=Infinity;
  for(const [width,height]of sizes){
    await p.setViewportSize({width,height});
    await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    const result=await p.evaluate(()=>{
      const d=new Trajectory.Display(document),k=latest.k,L=latest.V,boxes=L.boxes;
      const hits=(p,r)=>boxes.some(([l,t,w,h])=>p[0]>l-r&&p[0]<l+w+r&&p[1]>t-r&&p[1]<t+h+r);
      let faults={},n=0,verified=0,minimum=Infinity;
      function hit(s){faults[s]=(faults[s]||0)+1}
      for(const angle of [0,1,12,46,60,70,85,90,102,112,140,164,179,180])
      for(const bz of [-1,1])for(const pol of [-1,1])for(const a of ['free','front','side']){
        const group=Motion.series({angle,bz,pol}),options={rot:Motion.cameras[a],t:0,zoom:1,locked:0,
           layers:{field:false,path:false,velocity:true,force:true,ruler:false}};
        const camera=d.draw(group,options).V;
        for(let i=0;i<=90;i++){
          const t=group.duration*i/90,s=group.a.at(t),pos=camera.project(s.pos);n++;
          if(hits(pos,k*11))hit('charge');
          let check=false;
          for(const [x,len] of [[s.vel,82],[s.f,62]]){
            const v=camera.vec(x),l=Math.hypot(v[0],v[1]);
            if(l<1e-4*Motion.norm(x)||!l)continue;
            const q=[pos[0]+v[0]*len*k/l,pos[1]+v[1]*len*k/l];
            if(hits(q,5)||q[0]<10||q[0]>L.w-10||q[1]<10||q[1]>L.h-10)check=true;
          }
          if(check){
            options.t=t;const nd=d.draw(group,options);verified++;
            for(const arrow of nd.items[0].vectors){
              if(!arrow.end||hits(arrow.end,arrow.symbol?7:4))hit(arrow.type);
              if(arrow.length)minimum=Math.min(minimum,arrow.length);
            }
          }
        }
      }
      return {n,verified,faults,minimum};
    });
    total+=result.n;rechecked+=result.verified;
    smallest=Math.min(smallest,result.minimum);
    assert.deepEqual(result.faults,{},JSON.stringify([width,height,result]));
  }
  console.log('PASS charge positions',total,', redisplayed possible obstructions',rechecked,', shortest checked arrow',smallest.toFixed(2),'px.');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
