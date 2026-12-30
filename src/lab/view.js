(function(host){
'use strict';
const {tau,clamp,add,mul,dot,norm,unit,camera,cameras}=Motion;
const {quantities:qty}=Physics;
const C={a:'#74eaf6',b:'#c69bff',v:'#7bf2bc',f:'#ffbb72',field:'#87baff',text:'#e7f3ff',low:'#92aac2',grid:'#6087a5'};
const fonts='"Noto Sans SC","Microsoft YaHei",system-ui,sans-serif',math='Cambria,Georgia,"Times New Roman",serif';
const xy=(x,y)=>[x,y],add2=(a,b,s=1)=>[a[0]+b[0]*s,a[1]+b[1]*s],delta=(a,b)=>[a[0]-b[0],a[1]-b[1]];
const mag=v=>Math.hypot(v[0],v[1]),U=v=>[v[0]/(mag(v)||1),v[1]/(mag(v)||1)],N=v=>[v[1],-v[0]];
const alpha=(hex,a)=>hex+Math.round(255*clamp(a,0,1)).toString(16).padStart(2,'0');
const line=(c,a,b,col,w=1,dash=[])=>{c.strokeStyle=col;c.lineWidth=w;if(dash.length)c.setLineDash(dash);c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(b[0],b[1]);c.stroke();if(dash.length)c.setLineDash([])};
function path(c,pts,col,width,dash=[],fill=null){
 if(!pts.length)return;c.beginPath();c.moveTo(...pts[0].slice(0,2));for(let i=1;i<pts.length;i++)c.lineTo(pts[i][0],pts[i][1]);
 if(fill){c.closePath();c.fillStyle=fill;c.fill()}
 if(width){c.strokeStyle=col;c.lineWidth=width;if(dash.length)c.setLineDash(dash);c.stroke();if(dash.length)c.setLineDash([])}
}
function circle(c,p,r,fill,border=null,w=1){
 c.beginPath();c.arc(p[0],p[1],Math.max(0,r),0,tau);
 if(fill){c.fillStyle=fill;c.fill()}
 if(border){c.strokeStyle=border;c.lineWidth=w;c.stroke()}
}
function glow(c,p,r,col,a){
 const gr=c.createRadialGradient(p[0],p[1],0,p[0],p[1],r);
 gr.addColorStop(0,alpha(col,a));gr.addColorStop(.25,alpha(col,a*.5));gr.addColorStop(1,alpha(col,0));circle(c,p,r,gr);
}
function head(c,p,u,col,size,wing=.42){
 const b=add2(p,u,-size),n=N(u);
 path(c,[p,add2(b,n,size*wing),add2(b,u,size*.12),add2(b,n,-size*wing)],null,0,[],col);
}
function arrow(c,p,q,col,width,size){
 const u=U(delta(q,p));
 if(mag(delta(q,p))<1)return;
 size=Math.min(size,mag(delta(q,p))*.47);
 line(c,p,add2(q,u,-.73*size),col,width);head(c,q,u,col,size);
}
function text(c,word,p,col,size=13,align='center',italic=false,outline=false){
 c.textBaseline='middle';c.textAlign=align;c.font=(italic?'italic 600 ':'500 ')+size+'px '+(italic?math:fonts);
 if(outline){c.lineWidth=3.6;c.strokeStyle='#08121fcf';c.strokeText(word,p[0],p[1])}
 c.fillStyle=col;c.fillText(word,p[0],p[1]);
}
function glyph(c,p,out,col,r=7){
 circle(c,p,r,'#071725e8',col,1.4);
 if(out)circle(c,p,r*.29,col);
 else{const e=.43*r;line(c,add2(p,[1,1],-e),add2(p,[1,1],e),col,1.45);line(c,add2(p,[1,-1],-e),add2(p,[1,-1],e),col,1.45)}
}
function particle(c,p,r,col,pol,both=null){
 glow(c,p,4.8*r,col,.43);glow(c,p,2.4*r,col,.37);
 const g=c.createRadialGradient(p[0]-r*.31,p[1]-r*.42,0,p[0],p[1],r);
 g.addColorStop(0,'#ffffff');g.addColorStop(.37,'#effbff');g.addColorStop(1,col);
 circle(c,p,r,g,'#eeffff',1.15);
 if(both){c.beginPath();c.arc(p[0],p[1],r+.8,Math.PI*.5,Math.PI*1.5);c.strokeStyle=both;c.lineWidth=2.6;c.stroke()}
 const d=r*.48,ink='#0a2433';
 if(pol===0){text(c,'±',p,ink,1.52*r);return}
 line(c,add2(p,[1,0],-d),add2(p,[1,0],d),ink,r*.195);
 if(pol>0)line(c,add2(p,[0,1],-d),add2(p,[0,1],d),ink,r*.195);
}
function background(c,V,m,field){
 const {w,h}=V,k=clamp(Math.min(w,h)/470,.73,1.35);
 c.fillStyle='#060e19';c.fillRect(0,0,w,h);
 const g=c.createRadialGradient(w*.51,h*.48,1,w*.51,h*.48,Math.max(w*.57,h*.8));
 g.addColorStop(0,'#102b40');g.addColorStop(.39,'#0e2031');g.addColorStop(.82,'#091420');g.addColorStop(1,'#08111e');
 c.fillStyle=g;c.fillRect(0,0,w,h);
 if(!m.B||!field)return;
 const b=V.vec(m.bvec),u=U(b),n=N(u),amp=clamp(.67+Math.sqrt(m.p.field)*.73,.7,1.36);
 const spacing=clamp(Math.min(w,h)*.125,35,79);
 if(mag(b)<.0001){
  for(let i=0;i<=Math.ceil(w/spacing);i++)for(let j=0;j<=Math.ceil(h/spacing);j++){
   const p=[(i+.42)*spacing,(j+.25)*spacing],opacity=(.35-.24*Math.hypot(p[0]/w-.5,p[1]/h-.5))*amp;
   const color=alpha(C.field,opacity),r=3.6*k;
   if(b[2]<0){line(c,add2(p,[1,1],r),add2(p,[1,1],-r),color,1.15*k);line(c,add2(p,[1,-1],r),add2(p,[1,-1],-r),color,1.15*k)}
   else{circle(c,p,r*1.27,null,color,k);circle(c,p,r*.42,color)}
  }
 }else{
  const size=Math.hypot(w,h)*.56,mid=[w*.5,h*.5],count=Math.ceil(size/spacing);
  for(let i=-count;i<=count;i++){
   const p=add2(mid,n,spacing*(i+.44)),lo=add2(p,u,-size),hi=add2(p,u,size);
   const tint=c.createLinearGradient(...lo,...hi);
   for(const [z,a]of [[0,0],[.22,.15],[.52,.071],[.76,.147],[1,0]])tint.addColorStop(z,alpha(C.field,a*amp));
   line(c,lo,hi,tint,.94*k);
   const step=3.15*spacing;
   for(let j=-Math.ceil(size/step);j<=Math.ceil(size/step);j++){
    const q=add2(p,u,(j+.17+(i%2)*.49)*step);
    if(q[0]<2||q[0]>w-2||q[1]<2||q[1]>h-2)continue;
    const al=clamp(.18+.34*Math.hypot((q[0]/w-.5),(q[1]/h-.5)),.18,.42)*amp;
    arrow(c,add2(q,u,-25*k),q,alpha(C.field,al),1.15*k,8.2*k);
   }
  }
 }
}
function ring(c,V,m,z,col,alpha1=.55,fill=null){
 const p=V.project(m.axis(z)),r=V.scale*m.radius,h=r*Math.abs(V.Z[2]);
 if(r<2)return;
 c.beginPath();c.ellipse(p[0],p[1],r,Math.max(.15,h),Math.PI*.5-V.roll,0,tau);
 if(fill){c.fillStyle=fill;c.fill()}
 c.lineWidth=.95;c.setLineDash([3,5]);c.strokeStyle=alpha(col,alpha1);c.stroke();c.setLineDash([]);
}
function dimension(c,a,b,away,label,sz=15){
 const d=delta(b,a),u=U(d),n=U(away),len=mag(d);if(len<35)return;
 const col='#aac8dfc5';
 line(c,a,b,col,1);
 for(const pt of [a,b])line(c,add2(pt,n,-4),add2(pt,n,4),col);
 if(len>52){
  head(c,a,[-u[0],-u[1]],col,6,.35);head(c,b,u,col,6,.35);
 }
 if(label)text(c,label,add2(add2(a,d,.5),n,13),'#d6e9fa',sz,'center',true,true);
}
function guides(c,V,m,g,k){
 if(m.linear)return;
 const start=V.project(m.axis(0)),end=V.project(m.axis(m.vz*g.duration)),r=m.radius*V.scale;
 if(!m.helix||mag(delta(end,start))<6){
  if(!g.b||mag(delta(end,start))===0){
   if(r>26){line(c,add2(start,[1,0],-5),add2(start,[1,0],5),'#b7c9d59c');line(c,add2(start,[0,1],-5),add2(start,[0,1],5),'#b7c9d59c')}
   circle(c,start,2.7*k,'#c1d8ed');
  }
  return;
 }
 const d=delta(end,start),u=U(d),n=N(u);if(n[1]>0){n[0]*=-1;n[1]*=-1}
 const a=add2(start,n,-r),b=add2(end,n,-r),e=add2(start,n,r),f=add2(end,n,r);
 if(r>=6){
  const light=c.createLinearGradient(...a,...e);
  for(const [x,v] of [[0,.107],[.075,.055],[.28,.014],[.44,.021],[.78,.032],[.94,.077],[1,.121]])light.addColorStop(x,alpha('#80cfee',v));
  path(c,[a,b,f,e],null,0,[],light);
  for(const [s,t] of [[a,b],[e,f]])line(c,s,t,'#96d4ee35');
  for(let i=0;i<=3;i++)ring(c,V,m,m.vz*i*m.period,C.field,i===0||i===3?.42:.26,i===0||i===3?'#74d1f50a':null);
 }
 line(c,add2(start,u,-22*k),add2(end,u,22*k),'#a4bfd896',1.2,[6,7]);
 for(let i=0;i<=3;i++)circle(c,add2(start,d,i/3),2.6*k,'#a1c5e5');
 const from=add2(add2(start,d,1/3),n,r+16*k),to=add2(from,d,1/3);
 if(mag(d)>125&&r>4&&from[1]>30&&to[1]>30)dimension(c,from,to,n,'h',17*k);
}
function scaleBar(c,V,k){
 const num=clamp(V.w*.1,55,93)/V.scale,z=10**Math.floor(Math.log10(num)),d=[1,2,5,10].map(v=>v*z).sort((x,y)=>Math.abs(x-num)-Math.abs(y-num))[0];
 const x=V.w<635?16:28,y=V.h-(V.w<635?21:32),end=x+d*V.scale;
 line(c,[x,y],[end,y],'#a5c4d9cc',1.4);
 for(const n of [x,end])line(c,[n,y-5],[n,y+2],'#a5c4d9cc',1.4);
 text(c,qty(d,'length'),[(x+end)*.5,y-14],'#c8dbee',V.w<635?11:13,'center',false,true);
}
// Keep depth on each point. Only the depth relative to the local guiding centre
// controls brightness so a long helix never loses contrast at its far end.
function trace(m,V,duration){
 const count=m.linear?2:Math.max(180,Math.round(duration/m.period*240));
 const points=[];for(let i=0;i<=count;i++){
  const s=m.at(duration*i/count),p=V.project(s.pos);
  p[3]=m.linear?0:(p[2]-V.project(s.axis)[2])/(V.scale*m.radius);
  points.push(p);
 }
 return points;
}
function track(c,data,phase,k,col,backgroundOnly=false){
 const total=data.length-1;
 if(backgroundOnly){
  if(total<=2){path(c,data,alpha(col,.53),1.55*k,[7,6]);return}
  path(c,data,alpha(col,.043),11*k);
  for(let i=0;i<total;i+=6){
   const d=(data[i][3]+1)*.5;
   path(c,data.slice(i,i+7),alpha(col,.21+d*.32),(.96+.76*d)*k);
  }
  return;
 }
 if(phase<.00001)return;
 const count=total*phase,b=Math.floor(count),end=data[b+1]?add2(data[b],delta(data[b+1],data[b]),count-b):data[total];
 const pts=data.slice(0,b+1);pts.push(end);
 path(c,pts,alpha(col,.043),14.5*k);path(c,pts,alpha(col,.095),7*k);
 if(total>2)for(let i=0;i<pts.length-1;i+=5){
   const d=(data[i][3]+1)*.5;
   path(c,pts.slice(i,i+6),alpha(col,.45+d*.48),(1.45+d*1.55)*k);
 }else path(c,pts,col,2.2*k);
 const step=Math.max(1,Math.floor(total*.045));
 const tail=pts.slice(-step-1);
 if(tail.length>=2){
   const gd=c.createLinearGradient(tail[0][0],tail[0][1],...end.slice(0,2));gd.addColorStop(0,alpha(col,0));gd.addColorStop(1,'#efffff');
   path(c,tail,gd,2.7*k);
 }
}
function comparisonGhost(c,V,past,k){
 const m=past.a;
 const pts=trace(m,V,past.duration);
 if(!pts.length)return;
 path(c,pts,'#07101d91',3.1*k);
 path(c,pts,'#c9deed9e',1.45*k,[5*k,6*k]);
}
function mainBackground(c,V,g,layers,k,ghost){
 background(c,V,g.a,layers.field);
 if(layers.ruler)for(const m of g.list)guides(c,V,m,g,k);
 if(ghost&&layers.path)comparisonGhost(c,ghost.V,ghost.g,k);
 const traces=g.list.map((m,i)=>{
  const pts=trace(m,V,g.duration),color=i?C.b:C.a;
  if(layers.path)track(c,pts,0,k,color,true);
  if(layers.ruler){
   const p=pts[0];circle(c,p,4.5*k,'#051019',color,1.4*k);
   if(!m.linear&&!g.b){
    for(const j of [.25,.55,.83]){
      const s=m.at(j*g.duration),pt=V.project(s.pos),dir=V.vec(s.vel);
      if(mag(dir)>.08*m.v&&m.radius*V.scale>25)head(c,pt,U(dir),alpha(color,.84),8.4*k);
    }
   }
  }
  return pts;
 });
 return traces;
}
// Clip screen-space directions against the real HUD rectangles. During auto-fit,
// reserve room for the charge AND at least 25 px of outgoing arrow over the whole
// trajectory. Sampling the entire path avoids a camera that breathes during a turn.
function obstacles(el,w,h){
 const origin=el.getBoundingClientRect(),list=[];
 for(const sel of ['.stageInfo','.views','.lensTools']){
  const r=el.parentNode.querySelector(sel).getBoundingClientRect();
  list.push([r.left-origin.left,r.top-origin.top,r.width,r.height]);
 }
 list.push([0,h-(w<635?48:63),w<635?104:157,65]);
 return list;
}
function clipRay(p,dir,boxes,margin,max){
 let limit=max;
 for(const box of boxes){
  let begin=0,end=max;
  for(let j=0;j<2;j++){
   const a=box[j]-p[j]-margin,b=box[j]+box[j+2]-p[j]+margin,d=dir[j];
   if(Math.abs(d)<1e-10){if(a>0||b<0)end=-1;continue}
   const s=a/d,t=b/d;
   begin=Math.max(begin,Math.min(s,t));end=Math.min(end,Math.max(s,t));
  }
  if(end>=begin)limit=Math.min(limit,begin);
 }
 return limit;
}
function clearance(group,V,mid,boxes,k){
 let fit=1;
 for(const m of group.list){
  const n=m.linear?1:Math.ceil(group.duration/m.period*126);
  for(let j=0;j<=n;j++){
   const q=V.project(m.at(j*group.duration/n).pos);
   fit=Math.min(fit,clipRay(mid,delta(q,mid),boxes,Math.max(28,32*k),1));
  }
 }
 return Math.max(.6,fit);
}
function tagLayout(c,V,k,labels){
 const {w,h}=V,small=w<610;
 const avoid=V.boxes.slice();
 const hit=(r,a)=>!(r[0]+r[2]<a[0]||a[0]+a[2]<r[0]||r[1]+r[3]<a[1]||a[1]+a[3]<r[1]);
 function reserve(p,r){avoid.push([p[0]-r,p[1]-r,2*r,2*r])}
 function tag(s,prefs,col,sz=17,italic=true){
  const ww=(s.length===1?sz:s.length*sz*.94)*k+5,ht=sz*k+5;
  for(const p of prefs){
   const rect=[p[0]-ww/2,p[1]-ht/2,ww,ht];
   if(rect[0]<2||rect[1]<2||rect[0]+ww>w-2||rect[1]+ht>h-2||avoid.some(a=>hit(rect,a)))continue;
   avoid.push(rect);text(c,s,p,col,clamp(sz*k,11,26),'center',italic,true);labels.push({s,x:p[0],y:p[1]});return true;
  }
  return false;
 }
 return {tag,reserve};
}
function vector(c,V,k,m,p,s,type,layout,pair,index){
 const force=type==='f',vec=s[type],mag0=force?m.force:m.v;
 if(!(mag0>0))return null;
 const proj=V.vec(vec),u=U(proj),n=N(u);
 const col=force?C.f:C.v;
 const name=force?'F':m.helix&&Math.abs(V.tilt)<1e-5?'v⊥':'v';
 const record={type,x:p[0],y:p[1],world:vec,mag:mag0,into:proj[2]<0};
 if(mag(proj)/mag0<1e-4){
   const shift=force?[1,-1]:[-1,-1],q=add2(p,shift,19*k);
   line(c,p,q,alpha(col,.7),1.1,[3,2]);glyph(c,q,proj[2]>0,col,8*k);layout.reserve(q,9*k);
   layout.tag(name,[add2(q,[shift[0],0],18*k),add2(q,[0,-1],17*k)],col,18);
   return {...record,end:q,symbol:true};
 }
 // Direction indicators are normalized AFTER projection. No length ever depends on r.
 // A dot/cross replaces the direction when it projects to a point.
 const len=(force?62:82)*k*(pair?.80:1);
 let limit=clipRay(p,u,V.boxes,6,len);
 for(const [j,d] of [V.w,V.h].entries()){
   if(Math.abs(u[j])>1e-7)limit=Math.min(limit,((u[j]>0?d-10:10)-p[j])/u[j]);
 }
 if(limit<11)return {...record,clipped:true};
 const b=add2(p,u,limit);
 arrow(c,p,b,'#09131dd9',4.4*k,13.1*k);
 arrow(c,p,b,col,2.4*k,11.9*k);
 const mid=add2(p,u,limit*.67);
 const off=(force?-1:1)*(index===0?1:-1);
 layout.tag(name,[add2(b,u,14*k),add2(mid,n,off*15*k),add2(mid,n,-off*15*k),add2(b,n,off*15*k),add2(b,n,-off*15*k)],col,20);
 return {...record,end:b,length:limit,symbol:false};
}
function moving(c,V,g,k,layers,traces,time,orth){
 const phase=clamp(time/g.duration,0,1);
 const labels=[],layout=tagLayout(c,V,k,labels);
 const items=g.list.map((m,i)=>{
  const s=m.at(time),pos=V.project(s.pos),col=i?C.b:C.a;
  layout.reserve(pos,12*k);
  if(layers.path)track(c,traces[i],phase,k,col);
  return {m,i,s,pos,col,vectors:[]};
 });
 const coincide=items.length===2&&mag(delta(items[0].pos,items[1].pos))<14*k;
 for(const {m,s,pos,i,col} of items)if(layers.ruler&&s.axis){
  const q=V.project(s.axis),v=delta(pos,q);
  if(!g.b&&m.helix&&mag(v)>10)circle(c,q,2.55*k,C.text);
  if(mag(v)>10)line(c,q,pos,'#c4e1e48e',1.3*k,[4.1*k,5.7*k]);
 }
 for(const item of items){
  const {m,s,pos,i,col}=item;
  if(coincide&&i&&g.test!=='sign')continue;
  const arr=item.vectors;
  if(layers.velocity&&(!coincide||i===0))arr.push(vector(c,V,k,m,pos,s,'vel',layout,!!g.b,i));
  if(layers.force&&m.force)arr.push(vector(c,V,k,m,pos,s,'f',layout,!!g.b,i));
  if(!g.b&&m.force&&layers.ruler&&layers.velocity&&layers.force){
   const vs=U(V.vec(s.vel)),fs=U(V.vec(s.f));
   if(Math.abs(dot(vs,fs))<1e-4&&arr.every(z=>z&&z.length>24*k)){
    const a=add2(pos,vs,16*k),b=add2(pos,fs,16*k),q=add2(a,fs,16*k);
    path(c,[a,q,b],'#e0f5ffb9',1.1*k);
    if(orth){
     const measure=Math.acos(clamp(dot(s.f,s.vel)/(m.v*m.force),-1,1))*180/Math.PI;
     const center=add2(pos,[1,-1],34*k);
     c.beginPath();c.arc(pos[0],pos[1],31*k,-Math.PI/2,0);c.strokeStyle='#d9effa70';c.lineWidth=1.2*k;c.stroke();
     text(c,measure.toFixed(0)+'°',center,C.text,18*k,'center',false,true);layout.reserve(center,16*k);
    }
   }
  }
 }
 for(const {m,s,pos,i,col} of items){
  const q=s.axis?V.project(s.axis):null;
  if(!g.b&&q&&layers.ruler){
   const v=delta(pos,q),n=N(U(v));
   if(mag(v)>95*k&&Math.abs(V.Z[2])>.95){
    const pt=add2(q,v,.23);
    layout.tag('r',[add2(pt,n,13*k),add2(pt,n,-13*k)],'#d2e7f8',16);
   }
   if(!m.helix&&mag(v)>38*k)layout.tag('O',[add2(q,U(v),-18*k),add2(q,[0,1],18*k),add2(q,[1,0],-18*k)],'#c3d8ec',15);
  }
  if(g.b&&!coincide){
   const dir=q?U(delta(pos,q)):[0,1];
   layout.tag(i?'B':'A',[add2(pos,dir,23*k),add2(pos,N(dir),-23*k),add2(pos,N(dir),23*k),add2(pos,[0,1],26*k)],col,15,false);
  }
  if(!g.b&&layers.ruler&&mag(delta(traces[i][0],pos))>60*k){
   const pt=traces[i][0];
   layout.tag('起点',[add2(pt,[0,1],18*k),add2(pt,[0,-1],18*k),add2(pt,[-1,0],25*k),add2(pt,[1,0],25*k)],C.low,12,false);
  }
 }
 if(coincide){
  const p=items[0].pos;particle(c,p,10*k,C.a,g.test==='sign'?0:g.a.p.pol,C.b);
  layout.tag('A / B',[add2(p,[0,1],23*k),add2(p,[-1,0],32*k)],C.text,12,false);
 }else for(const {m,pos,col} of items)particle(c,pos,10.25*k,col,m.p.pol);
 scaleBar(c,V,k);
 return {items,labels};
}
function mini(c,w,h,g,t,key){
 const m=g.a,paper=key==='front',mobile=w<157;
 const V=camera(g,cameras[key],w,h,{area:[w*(paper?.74:.85),h*(mobile?.70:.77)],center:[w*.5,h*.5]});
 const points=trace(m,V,g.duration),pos=V.project(m.at(t).pos),cen=V.project(m.axis(0)),r=V.scale*m.radius;
 const pt0=points[0],pt1=points.at(-1);
 const col=C.a;
 if(paper&&m.radius){
  for(const dir of [[1,0],[0,1]])line(c,add2(cen,dir,-1.2*r),add2(cen,dir,1.2*r),'#86acd740',1);
  circle(c,cen,r,null,alpha(col,.5),1.25);circle(c,cen,2,'#91abc1');
  const vector=delta(pos,cen);
  line(c,cen,pos,alpha(C.text,.85),1.15,[3,3]);
  if(r>23){
   const pt=add2(add2(cen,vector,.45),N(U(vector)),8);
   text(c,'r',pt,'#d0e8ef',12,'center',true,true);
  }
  const f=(t/m.period)%1;
  if(t>0){c.beginPath();c.arc(cen[0],cen[1],r,m.turn*Math.PI/2,m.turn*(Math.PI/2-tau*(f<.0001?1:f)),-m.turn<0);c.strokeStyle=alpha(col,.77);c.lineWidth=1.9;c.stroke()}
 }else{
  const mid=[w/2,h/2];
  if(m.linear){
   line(c,[mid[0]-w*.43,mid[1]],[mid[0]+w*.43,mid[1]],'#94b6d43e',1,[5,5]);
  }else{
   line(c,[mid[0]-w*.46,mid[1]],[mid[0]+w*.46,mid[1]],'#94b6d44d',1,[5,5]);
   if(m.helix&&Math.abs(pt1[0]-pt0[0])>72){
    const pitch=(pt1[0]-pt0[0])/3;const y=mid[1]-r-5;
    if(y>21)dimension(c,[pt0[0]+pitch,y],[pt0[0]+pitch*2,y],[0,-1],'h',12);
    else if(Math.abs(pitch)>38){
     const a=V.project(m.axis(m.vz*m.period)),b=V.project(m.axis(m.vz*m.period*2));
     dimension(c,a,b,[0,1],'h',13);
    }
   }
  }
  path(c,points,alpha(col,.38),1.3);track(c,points,t/g.duration,.67,col);
  if(mag(delta(pt0,pt1))>20||!m.linear)circle(c,pt0,2.3,'#081725',col);
 }
 if(m.linear&&mag(delta(pt1,pt0))<.25){
  const d=V.vec(m.at(t).vel);
  glyph(c,pos,d[2]>0,C.a,7);
 }else{glow(c,pos,16,col,.38);circle(c,pos,mobile?3.4:4.2,'#defeff',col,1.1)}
 return {position:pos,scale:V.scale,width:w,height:h};
}
function triangle(c,w,h,m){
 const small=w<155,labels=w>215,area=labels?w*.51:w;
 const size=Math.min(h*.64,area*.58),x=size*m.vAlong/m.v,y=-size*m.vx/m.v;
 const origin=[area*.48-x*.40,h*.55-y*.36],q=[origin[0]+x,origin[1]+y],foot=[q[0],origin[1]];
 line(c,[area*.065,origin[1]],[area*.932,origin[1]],'#779db966');
 head(c,[area*.935,origin[1]],[1,0],'#85a6c5',5);
 if(m.B&&w>172)text(c,'B',[area*.93,clamp(origin[1]+12,11,h-8)],'#aac6e6',12,'center',true);
 if(m.p.angle>5&&m.p.angle<180&&size>28){
  const end=-m.p.angle*Math.PI/180,rr=Math.min(size*.31,17);
  c.beginPath();c.moveTo(...origin);c.arc(origin[0],origin[1],rr,0,end,true);c.closePath();
  c.fillStyle='#ffbf761e';c.fill();c.beginPath();c.arc(origin[0],origin[1],rr,0,end,true);
  c.lineWidth=1;c.strokeStyle='#ebb471ce';c.stroke();
  if(w>201&&m.p.angle>32&&m.p.angle<159){
    const z=add2(origin,[Math.cos(end*.5),Math.sin(end*.5)],rr+10);
    text(c,'θ',z,'#ffd89c',12,'center',true,true);
  }
 }
 if(Math.abs(x)>1)arrow(c,origin,foot,C.field,1.65,6.5);
 if(Math.abs(y)>1)arrow(c,foot,q,C.a,1.65,6.5);
 if(Math.abs(y)>13&&Math.abs(x)>11){
  const sign=Math.sign(x);
  path(c,[add2(foot,[-sign,0],7),add2(foot,[-sign,-1],7),add2(foot,[0,-1],7)],'#baccd78c',1);
 }
 arrow(c,origin,q,C.v,2.3,8.5);circle(c,origin,2.7,'#ebf2f8');
 const label=(s,v,color,size=13)=>text(c,s,[clamp(v[0],10,w-11),clamp(v[1],9,h-8)],color,size,'center',true,true);
 const d=delta(q,origin);
 label('v',add2(add2(origin,d,.65),N(U(d)),(x<0?-1:1)*10),C.v,small?13:15);
 if(labels){
  const a=area+6;
  for(const [n,s,value,color]of [[-1,'v⊥',m.vx,C.a],[1,'v∥',m.vAlong,C.field]]){
   const y=h/2+n*14;text(c,n<0?'垂直':'平行',[a-6,y],color,12,'left');
   text(c,Number((value/1000).toFixed(1))+' km/s',[a+26,y],'#d4e5f6',w<242?11:12,'left');
  }
 }else{
  if(Math.abs(y)>8)label('v⊥',[(x<0?-1:1)*10+q[0],(q[1]+foot[1])/2],C.a,11.5);
  if(Math.abs(x)>8)label('v∥',[(foot[0]+origin[0])*.5,foot[1]+10],C.field,11.5);
 }
}
function race(c,w,h,g,t){
 const small=w<580,max=Math.max(g.a.v,g.b.v)*g.duration;
 const x0=small?21:26,x1=w-(small?77:114),length=x1-x0;
 for(const [i,m]of g.list.entries()){
  const y=h*(i?.74:.26),col=i?C.b:C.a,distance=m.v*t;
  const end=x0+length*m.v*g.duration/max,p=x0+length*distance/max;
  text(c,i?'B':'A',[2,y],col,small?12:14,'left');
  line(c,[x0,y],[end,y],alpha(col,.41),2);
  for(const x of [x0,end])line(c,[x,y-6],[x,y+6],alpha(col,.7));
  line(c,[x0,y],[p,y],col,2.4);glow(c,[p,y],16,col,.42);circle(c,[p,y],4.1,col,'white',1);
  text(c,(t/m.period).toFixed(2)+' 周',[w-1,y],col,small?12:14,'right');
 }
}
function surface(el){
 const r=el.getBoundingClientRect();if(!r.width||!r.height)return null;
 const dpr=clamp(devicePixelRatio||1,el.id==='space'?1.35:1.65,2.4),w=r.width,h=r.height;
 const a=Math.round(w*dpr),b=Math.round(h*dpr);
 if(a!==el.width||b!==el.height){el.width=a;el.height=b}
 const c=el.getContext('2d');c.setTransform(a/w,0,0,b/h,0,0);c.clearRect(0,0,w,h);
 c.lineCap='round';c.lineJoin='round';return {c,w,h}
}
class Display{
 constructor(root){
  this.nodes={};for(const id of ['space','front','side','split','arcTrack'])this.nodes[id]=root.getElementById(id);
  this.bg=document.createElement('canvas');this.cache=null;
 }
 draw(g,opt){
  const el=this.nodes.space,s=surface(el);if(!s)return;
  const {w,h,c}=s,small=w<610;
  const k=clamp(Math.min(h/428,w/712),.74,1.3);
  const scale=opt.locked;
  const layout={area:[w-(small?91:150),h-(small?128:150)],center:[w/2,h*.51],lock:scale,zoom:opt.zoom};
  if(opt.orth)layout.area[0]=w-(small?143:204);
  let V=camera(g,opt.rot,w,h,layout),ghost=null;
  if(opt.past&&opt.layers.path){
   const other=camera(opt.past,opt.rot,w,h,layout);
   // Compare at exactly one spatial scale. If the old object is more than four
   // times larger, keep the new one legible and let the old one go out of frame.
   layout.lock=scale||Math.max(V.natural*.25,Math.min(V.natural,other.natural));
   V=camera(g,opt.rot,w,h,layout);ghost={V:camera(opt.past,opt.rot,w,h,layout),g:opt.past};
  }
  const key=[el.width,el.height,...opt.rot,V.scale,scale,ghost?.V.scale,...Object.values(opt.layers),opt.orth,w,h,window.innerWidth].join('|');
  if(!this.cache||this.cache.g!==g||this.cache.key!==key||this.cache.previous!==opt.past){
   const boxes=obstacles(el,w,h);
   if(!scale&&opt.zoom===1){
    let factor=clearance(g,V,layout.center,boxes,k);
    if(ghost&&Math.abs(ghost.V.natural-V.scale)<.000005)factor=Math.min(factor,clearance(ghost.g,ghost.V,layout.center,boxes,k));
    if(factor<1){
     layout.lock=V.scale*factor;V=camera(g,opt.rot,w,h,layout);
     if(ghost)ghost.V=camera(ghost.g,opt.rot,w,h,layout);
    }
   }
   V.boxes=boxes;
   this.bg.width=el.width;this.bg.height=el.height;
   const bc=this.bg.getContext('2d');bc.setTransform(el.width/w,0,0,el.height/h,0,0);
   bc.lineJoin='round';bc.lineCap='round';
   this.cache={g,key,V,ghost,previous:opt.past,traces:mainBackground(bc,V,g,opt.layers,k,ghost)};
  }
  V=this.cache.V;ghost=this.cache.ghost;
  c.drawImage(this.bg,0,0,w,h);
  const result=moving(c,V,g,k,opt.layers,this.cache.traces,opt.t,opt.orth),insets={};
  if(g.b){
   const z=surface(this.nodes.arcTrack);if(z)race(z.c,z.w,z.h,g,opt.t);
  }else{
   for(const name of ['front','side','split']){
    const z=surface(this.nodes[name]);if(!z)continue;
    if(name==='split')triangle(z.c,z.w,z.h,g.a);else insets[name]=mini(z.c,z.w,z.h,g,opt.t,name);
   }
  }
  return {...result,V,insets,k,ghost,clipped:V.box.span[0]*V.scale>w-16||V.box.span[1]*V.scale>h-20};
 }
}
host.Trajectory={Display};
})(globalThis);
