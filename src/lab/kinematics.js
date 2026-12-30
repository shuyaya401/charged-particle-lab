// Analytic trajectories. SI throughout except the public controls (u, e, T, km/s, degrees).
(function(host){
 'use strict';
 const PH=typeof module==='object'&&module.exports?require('../physics.js'):host.Physics;
 const {orbit,tau,defaults}=PH;
 const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
 const add=(a,b)=>a.map((x,i)=>x+b[i]), mul=(a,s)=>a.map(x=>x*s);
 const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
 const norm=a=>Math.hypot(...a);
 const unit=a=>mul(a,1/(norm(a)||1));
 const d2r=Math.PI/180;
 const SEC=100e-9;
 const cameras={front:[0,0,0],side:[Math.PI/2,0,0],free:[1.10,.325,-.42]};
 function model(p,origin='axis'){
  const orbit1=orbit(p);
  // In a common-source comparison both initial positions are exactly the origin.
  const dy=origin==='source'&&!orbit1.linear?orbit1.turn*orbit1.radius:0;
  const vAlong=p.bz*orbit1.vz;
  const bvec=[0,0,p.bz],axis=z=>[0,dy,z];
  function at(t){
   const s=orbit1.state(t);
   return {pos:[s.pos[0],s.pos[1]+dy,s.pos[2]],vel:s.vel,f:s.f,axis:s.axis?axis(s.pos[2]):null,
       along:[0,0,orbit1.vz],trans:[s.vel[0],s.vel[1],0]};
  }
  return {...orbit1,origin,at,axis,dy,vAlong,bvec};
 }
 function series(input={},test=''){
  const p={...defaults,...input};
  if(!p.field||p.angle!==90)test='';
  const origin=test&&test!=='velocity'?'source':'axis';
  const a=model(p,origin);
  let b=null;
  if(test){
   const q={...p};
   if(test==='velocity')q.speed/=2;
   else if(test==='sign')q.pol*=-1;
   else if(test==='field')q.field*=2;
   else if(test==='mass')q.mass*=2;
   else throw Error('Unknown comparison');
   b=model(q,origin);
  }
  const duration=a.duration;
  // The common clock runs for one orbit of A, or three turns for a helix.
  return {a,b,list:b?[a,b]:[a],duration,test,origin,
    mode:b?'pair':a.linear?'line':a.helix?'helix':'circle',
    period:a.period,turns:a.helix?3:1};
 }
 function advance(t,dt,rate=1){return t+dt*rate*SEC}
 function lens([tilt,roll,az]){
  const ca=Math.cos(az),sa=Math.sin(az),ct=Math.cos(tilt),st=Math.sin(tilt),cr=Math.cos(roll),sr=Math.sin(roll);
  const X=[ct*ca*cr-sa*sr,-ct*sa*cr-ca*sr,-st*cr];
  const Y=[-ct*ca*sr-sa*cr,ct*sa*sr-ca*cr,st*sr];
  const Z=[st*ca,-st*sa,ct];
  const vec=q=>[dot(X,q),dot(Y,q),dot(Z,q)];
  return {X,Y,Z,vec,tilt,roll,az};
 }
 function bounds(group,L){
  const lo=[Infinity,Infinity],hi=[-Infinity,-Infinity];
  for(const m of group.list){
   const one=m.linear?m.at(0).pos:m.axis(0);
   const two=m.linear?m.at(group.duration).pos:m.axis(m.vz*group.duration);
   const A=L.vec(one),B=L.vec(two);
   for(let k=0;k<2;k++){
    const row=k?L.Y:L.X,extent=(m.radius||0)*Math.hypot(row[0],row[1]);
    lo[k]=Math.min(lo[k],A[k]-extent,B[k]-extent);
    hi[k]=Math.max(hi[k],A[k]+extent,B[k]+extent);
   }
  }
  return {mid:[(lo[0]+hi[0])*.5,(lo[1]+hi[1])*.5],span:[hi[0]-lo[0],hi[1]-lo[1]]};
 }
 function camera(group,rot,w,h,opt={}){
  const L=lens(rot),box=bounds(group,L);
  const usable=opt.area||[w*.79,h*.73];
  const fit=Math.min(usable[0]/Math.max(box.span[0],1e-11),usable[1]/Math.max(box.span[1],1e-11));
  // A line exactly parallel to the line of sight is a point, including at large scale.
  const maxlen=Math.max(...group.list.map(m=>m.linear?m.v*group.duration:Math.max(2*m.radius,Math.abs(m.vz)*group.duration)));
  const natural=group.a.linear?Math.min(fit,Math.min(w,h)*1.6/maxlen):fit;
  const scale=(opt.lock||natural)*(opt.zoom||1);
  const ox=(opt.center?.[0]??w/2)-box.mid[0]*scale,oy=(opt.center?.[1]??h/2)-box.mid[1]*scale;
  const project=q=>{const r=L.vec(q);return [ox+scale*r[0],oy+scale*r[1],scale*r[2]]};
  return {...L,project,w,h,scale,box,ox,oy,natural};
 }
 // The observer looks along v × F. The screen X basis is v/|v| and Y (up)
 // is F/|F|. Convert the orthonormal frame to the same orbit-camera angles.
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 function forceView(m,t){
  if(!m.force)return null;
  const s=m.at(t),x=unit(s.vel),up=unit(s.f),z=unit(cross(x,up)),r=Math.hypot(z[0],z[1]);
  const tilt=Math.atan2(r,z[2]),az=r>1e-10?Math.atan2(-z[1],z[0]):0;
  const zero=lens([tilt,0,az]);
  const roll=Math.atan2(dot(x,zero.Y),dot(x,zero.X));
  return [tilt,roll,az];
 }
 const api={forceView,cross,tau,SEC,d2r,model,series,lens,bounds,camera,cameras,advance,clamp,add,mul,dot,norm,unit};
 if(typeof module==='object'&&module.exports)module.exports=api;else host.Motion=api;
})(globalThis);
