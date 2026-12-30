(function(){
'use strict';
const $=id=>document.getElementById(id),all=q=>Array.from(document.querySelectorAll(q));
const {series,cameras,tau,SEC,advance,clamp}=Motion;
const {defaults,quantities:qty}=Physics;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const display=new Trajectory.Display(document),canvas=$('space');
const layers={velocity:true,force:true,field:true,ruler:true,path:true};
let p={...defaults,angle:70},test='',g=series(p),playing=!reduced,rate=1,t=g.duration*.5838;
let stopAt=null,hold=0,zoom=1,lock=0,rot=cameras.free.slice(),view='free',move=null,last=0,pending=0,dirty=true,modelView;
let touch=null,resume=false;
const icon=name=>'<svg aria-hidden="true"><use href="#i-'+name+'"/></svg>';
const pressed=(name,key)=>all('[data-'+name+']').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset[name]===String(key))));
const fmt=(num,d=1)=>Number(num.toFixed(d)).toString().replace('-','−');
const speed=v=>fmt(v/1000)+' km/s';
const timeText=v=>v>=1e-6?fmt(v*1e6,3)+' μs':fmt(v*1e9,1)+' ns';
const nice=v=>v.replace(/ (\S+)$/,' <small>$1</small>');
let past=null,remember=null,fieldMark='';
function reference(why,old){
 if(!['field','speed','mass','charge'].includes(why)||g.b||g.a.linear||old.a.linear||g.mode!==old.mode){past=null;return}
 if(!past||past.key!==why)past={key:why,before:old};
 if(past.before.a.p[why]===g.a.p[why])past=null;
}
function showChange(){
 $('observation').hidden=!!past;$('history').hidden=!past;
 if(!past)return;
 const from=past.before.a,m=g.a,k=past.key;
 const name={field:'磁场',speed:'初速率',mass:'质量',charge:'电荷量'}[k],u={field:' T',speed:' km/s',mass:' u',charge:' e'}[k];
 $('anchor').textContent='调节前　'+name+' '+from.p[k].toFixed(k==='field'?2:0+(k==='mass'?1:0))+u;
 const ratio=(key,prop)=>'<span>'+key+' <b>×'+Number((m[prop]/from[prop]).toPrecision(3))+'</b></span>';
 $('change').innerHTML=ratio('半径','radius')+ratio('周期','period')+ratio('磁力','force');
}
function displayField(V){
 const m=g.a,b=V.vec(m.bvec),along=Math.hypot(b[0],b[1])<.0001;
 const angle=Math.atan2(b[1],b[0])*180/Math.PI+45;
 const mark=!m.B?'zero':along?b[2]>0?'out':'in':'arrow';
 const key=[mark,m.p.field,g.test,p.bz].join(':');
 if(key!==fieldMark){
  const strength=g.test==='field'?'A '+p.field.toFixed(2)+' / B '+(2*p.field).toFixed(2)+' T':p.field.toFixed(2)+' T';
  $('magInfo').innerHTML=m.B?icon(mark)+'<span><i>B</i>　'+strength+'</span>':'无磁场　0 T';
  fieldMark=key;
 }
 const el=$('magInfo').firstElementChild;
 if(el&&mark==='arrow'){el.classList.add('magDir');el.style.transform='rotate('+angle+'deg)'}
}
function rotateTo(target,animate){
 const end=target.slice();
 if(!animate||reduced){rot=end;move=null;return}
 const from=rot.slice();
 for(const i of [1,2])from[i]=end[i]+Math.atan2(Math.sin(rot[i]-end[i]),Math.cos(rot[i]-end[i]));
 move={start:performance.now(),from,end};
}
function leaveForce(animate=true){
 if(!remember)return;
 const prior=remember;remember=null;view=prior.view;lock=prior.lock;zoom=prior.zoom;
 rotateTo(prior.rot,animate);conditions();invalidate();
}
function inspectAngle(){
 if(remember){leaveForce();return}
 if(!g.a.force||g.b)return;
 play(false);stopAt=null;hold=0;notice();
 remember={rot:rot.slice(),view,lock,zoom};
 view='perp';lock=0;zoom=1;
 for(const k of ['force','velocity']){layers[k]=true;document.querySelector('[data-layer="'+k+'"]').checked=true}
 rotateTo(Motion.forceView(g.a,t),true);conditions();invalidate();
}
function fastest(){return g.period?SEC/Math.min(g.period,g.b?.period||Infinity):0}
const sliders=[
 ['angle','入射夹角','θ',0,180,1,0,'°'],
 ['field','磁感应强度','B',0,.8,.01,2,'T'],
 ['speed','初速率','v₀',100,1000,25,0,'km/s']
];
const props=[['mass','质量','m',1,6,.5,'u'],['charge','电荷量','|q|',1,3,1,'e']];
for(const [key,label,s,min,max,step] of sliders){
 const box=document.createElement('div');box.className='knob';box.id='box-'+key;
 box.innerHTML='<div><label for="'+key+'"><span>'+label+'</span> <i>'+s+'</i></label><output id="'+key+'Value" for="'+key+'"></output></div>'+
   '<input type="range" min="'+min+'" max="'+max+'" step="'+step+'" id="'+key+'">';
 $('sliders').appendChild(box);
 $(key).addEventListener('input',e=>{p[key]=+e.target.value;recalculate(key)});
}
for(const [key,label,s,min,max,step,unit] of props){
 const box=document.createElement('div');box.className='property';
 box.innerHTML='<span>'+label+' <i>'+s+'</i></span><div class="inc"><button id="'+key+'Down" aria-label="减小'+label+'">'+icon('sub')+
 '</button><output id="'+key+'Value" aria-label="'+label+'"></output><button id="'+key+'Up" aria-label="增大'+label+'">'+icon('add')+'</button></div>';
 $('increments').appendChild(box);
 for(const [suffix,d] of [['Down',-step],['Up',step]])$(key+suffix).onclick=()=>{p[key]=clamp(p[key]+d,min,max);recalculate(key)};
}
function conditions(){
 const pair=!!g.b,m=g.a;
 pressed('mode',g.mode);pressed('camera',view);pressed('pol',p.pol);pressed('bz',p.bz);
 $('settings').textContent=pair?'粒子 A 的条件':'初始条件';
 $('comparison').hidden=!pair;$('box-angle').hidden=pair;
 $('sketches').hidden=pair;$('race').hidden=!pair;
 $('bLabel').textContent=m.B?'正面看磁场':'参考方向';
 $('orthogonal').hidden=pair||!m.force;
 $('orthogonal').setAttribute('aria-pressed',!!remember);
 $('orthogonal').querySelector('span').textContent=remember?'还原视角':'看直角';
 $('orthogonal').title=remember?'还原之前的视角':'定格，正对速度与磁力平面观察';
 $('box-angle').querySelector('label span').textContent=m.B?'入射夹角':'参考夹角';
 for(const [key,label,s,min,max,step,d,u]of sliders){
  const el=$(key);el.min=pair&&key==='field'?.01:min;el.value=p[key];
  el.style.setProperty('--value',(p[key]-Number(el.min))/(max-Number(el.min))*100+'%');
  $(key+'Value').innerHTML=p[key].toFixed(d)+(key==='angle'?'°':' <small>'+u+'</small>');
  el.setAttribute('aria-valuetext',p[key].toFixed(d)+' '+u);
 }
 for(const [key,label,s,min,max,step,unit] of props){
  $(key+'Value').textContent=p[key].toFixed(key==='mass'?1:0)+' '+unit;
  $(key+'Down').disabled=p[key]<=min;$(key+'Up').disabled=p[key]>=max;
 }
 $('cycle').textContent=m.linear?'演示全程':pair?'A 转一周':'演示一周';
 $('scaleLock').setAttribute('aria-pressed',!!lock);
 $('scaleLock').textContent=lock?'已锁比例':'锁定比例';
 $('scaleLock').title=lock?'解锁，恢复自动取景':'调参时保持每厘米对应的像素数不变';
 fieldMark='';displayField(Motion.lens(rot));
 $('relation').textContent=pair?test==='velocity'?'圆心对齐':'同一点发射':m.linear?'沿直线运动':m.helix?(m.vAlong>0?'沿磁场前进':'逆磁场前进'):'正面看为'+(m.turn>0?'逆时针':'顺时针');
 const metric=(key,s,q,tone)=>'<div class="metric"'+(tone?' style="--tone:var(--'+tone+')"':'')+'><span>'+key+' <i>'+s+'</i></span><strong>'+nice(q)+'</strong></div>';
 const R=qty(m.radius,'length'),period=qty(m.period,'time',4),force=qty(m.force,'force'),pitch=qty(m.pitch,'length');
 let explanation='';
 if(pair){
  const b=g.b;
  $('metrics').innerHTML=metric('A 半径','',R,'a')+metric('B 半径','',qty(b.radius,'length'),'b')+metric('A 周期','',period,'a')+metric('B 周期','',qty(b.period,'time',4),'b');
  const detail=({velocity:'相同的粒子，速率相差两倍。外圈的路程也长一倍，转一圈用时相同。',
   sign:'同点同向发射。反转电荷后，初始磁力反向，回旋半径和周期不变。',
   field:'两次独立实验。B 所在的磁场加倍，磁力加倍，半径和周期都减半。',
   mass:'保持速率和电荷相同。质量加倍，转弯半径和转一圈的时间都加倍。'})[test];
  explanation=detail;
  $('alignment').textContent='走过的路程';
  $('raceNote').textContent=({velocity:'同心出发 · 速率不同',sign:'同点出发 · 电荷相反',field:'同点出发 · 磁场不同',mass:'同点出发 · 质量不同'})[test];
 }else{
  $('metrics').innerHTML=metric('半径','r',R)+metric('周期','T',period)+metric('螺距','h',pitch)+metric('磁力','F',force);
  const projected=Math.abs(rot[0])<1e-5;
  if(!m.B)explanation='磁场为零，磁力也为零。粒子保持初速度，沿直线匀速前进。';
  else if(m.linear)explanation='初速度与磁场'+(m.vAlong<0?'反向':'同向')+'，垂直分量为零，磁力为零。';
  else if(m.helix)explanation='每转一圈，粒子'+(m.vAlong<0?'逆着':'顺着')+'磁场走 '+pitch+'。沿场分速度为 '+speed(m.vAlong)+'。';
  else explanation='速度垂直于磁场，磁力始终指向圆心。转向在变，速率保持不变。';
  if(projected&&m.vx===0)explanation='沿视线做匀速直线运动，正面投影固定在一点。切到侧面能看见位移。';
  if(projected&&m.helix)explanation='从正面只能看见垂直分速度，螺旋投影成圆。切到侧面可看见沿轴位移。';
 }
 if(remember)explanation='正对速度和磁力所在平面。两个箭头互相垂直，磁力不做功。';
 $('observation').textContent=explanation;showChange();
 if(remember){$('observation').hidden=false;$('history').hidden=true}
 const description=({line:'直线运动',circle:'圆周运动',helix:'螺旋运动',pair:'双粒子对照'})[g.mode];
 canvas.setAttribute('aria-label',description+'。'+explanation+'拖动旋转视角，双击复位。');
 $('front').setAttribute('aria-label','正面投影，'+(m.linear?m.vx?'直线':'点':'半径 '+R+' 的圆'));
 $('side').setAttribute('aria-label','侧面投影，'+(m.helix?'螺距 '+pitch:m.linear?'直线或点':'线段'));
 $('decompose').title='垂直分速度 '+speed(m.vx)+'，'+(m.B?'沿场分速度 ':'沿参考方向 ')+speed(m.vAlong)+'。点开查看公式';
 $('split').setAttribute('aria-label','垂直分速度 '+speed(m.vx)+'，沿'+(m.B?'场':'参考方向')+'分速度 '+speed(m.vAlong));
 $('condition').textContent=(pair?'粒子 A　':'')+description+'　'+(p.pol<0?'−':'+')+p.charge+' e　'+p.mass+' u　'+p.field.toFixed(2)+' T　'+p.speed+' km/s';
 $('values').textContent=(m.B?'与磁场':'与参考方向')+'夹角为 '+p.angle+'°，垂直分速度为 '+speed(m.vx)+'，'+(m.B?'沿场':'平行')+'分速度为 '+speed(m.vAlong)+'。';
 $('answer').textContent=m.linear?'当前为匀速直线运动，磁力为零，无实际回旋周期。':'当前半径 '+R+'，周期 '+period+'，螺距 '+pitch+'，磁力大小 '+force+'。';
}
function invalidate(){dirty=true;if(!pending&&!document.hidden)pending=requestAnimationFrame(loop)}
function notice(s=''){$('notice').hidden=!s;$('notice').textContent=s}
function play(active){
 if(active&&remember)leaveForce();
 if(active&&t>=g.duration-1e-18){t=0;hold=0}
 playing=active;last=0;const title=active?'暂停':'播放';
 $('play').title=title+'（空格）';$('play').setAttribute('aria-label',title);$('play').innerHTML=icon(active?'pause':'play');
 if(active)notice();invalidate();
}
function seek(to){
 stopAt=null;hold=0;t=clamp(to,0,g.duration);if(remember)rotateTo(Motion.forceView(g.a,t),false);notice();play(false)
}
function changeView(name,animate=true){
 if(remember)leaveForce(false);
 const end=(name==='free'&&g.a.linear&&g.a.vx>0?[1.03,.29,-.64]:cameras[name]).slice();
 view=name;zoom=1;
 rotateTo(end,animate);
 conditions();invalidate();
}
function recalculate(why){
 if(remember)leaveForce(false);
 const old=g,phase=t/old.duration;
 if(test&&p.field===0)p.field=.01;
 g=series(p,test);reference(why,old);t=g.duration*phase;stopAt=null;hold=0;last=0;notice();
 if(!test&&old.mode!==g.mode){
   const want=g.mode==='circle'?'front':'free';if(want!==view)changeView(want);
 }
 if(why==='pol'||why==='bz'){t=0;play(false)}
 conditions();invalidate();
}
function choose(mode){
 remember=null;past=null;
 test=mode==='pair'?$('test').value:'';
 if(!p.field)p.field=.20;
 p.angle=mode==='helix'?70:mode==='line'?0:90;
 g=series(p,test);lock=0;
 t=g.duration*(g.b?.31:g.mode==='helix'?.5838:g.mode==='line'?.45:.355);
 stopAt=null;hold=0;last=0;notice();changeView(g.b||mode==='circle'?'front':'free');
}
function focus(){if(remember)leaveForce(false);past=null;lock=0;zoom=1;changeView(view)}
function reset(){
 remember=null;past=null;
 p={...defaults,angle:70};test='';rate=1;lock=0;zoom=1;$('test').value='velocity';$('rate').value='1';
 all('[data-layer]').forEach(el=>{el.checked=true;layers[el.dataset.layer]=true});
 g=series(p);t=g.duration*.5838;stopAt=null;hold=0;changeView('free',false);notice();play(!reduced);
}
function render(){
 if(!dirty)return;
 modelView=display.draw(g,{rot,t,zoom,locked:lock,layers,past:remember?null:past?.before,orth:!!remember&&!move});
 if(!modelView)return;
 displayField(modelView.V);
 const phase=clamp(t/g.duration,0,1);
 const bar=$('scrub'),value=timeText(t);
 bar.value=Math.round(phase*7200);bar.style.setProperty('--value',phase*100+'%');bar.setAttribute('aria-valuetext',value);
 $('elapsed').textContent=value;
 $('progress').textContent=g.a.linear?timeText(g.duration):fmt(phase*g.turns,2)+' / '+g.turns+' 周';
 $('modelTime').textContent='1 秒 ↔ '+timeText(SEC*rate);
 $('slow').hidden=!(fastest()*rate>4);
 $('smaller').disabled=zoom<=.25;$('larger').disabled=zoom>=6;
 $('clip').hidden=!modelView.clipped;$('step').disabled=t>=g.duration-1e-18;
 if(g.b){
  const describe=m=>{
   const key=test==='velocity'?speed(m.v):test==='field'?m.p.field.toFixed(2)+' T':test==='mass'?m.p.mass+' u':(m.p.pol>0?'+':'−')+m.p.charge+' e';
   return key+'　'+qty(m.v*t,'length',3);
  };
  $('readA').textContent=describe(g.a);$('readB').textContent=describe(g.b);
 }
 dirty=false;
}
function loop(now){
 pending=0;if(document.hidden)return;
 if(move){
  let a=clamp((now-move.start)/520,0,1);a=a*a*(3-2*a);
  rot=move.end.map((to,i)=>move.from[i]+(to-move.from[i])*a);
  if(a>=1){move=null;conditions()}
  dirty=true;
 }
 if(playing){
  const dt=last?Math.max(0,now-last)*.001:0;last=now;
  if(hold>0){hold-=dt;if(hold<=0)t=0}
  else{
   t=advance(t,dt,rate);
   if(stopAt!==null&&t>=stopAt){
    t=stopAt;stopAt=null;play(false);
    notice(g.a.linear?'匀速直线运动，磁力为零':g.b?({velocity:'A、B 同时转完一周',sign:'转向相反，同时回到起点',field:'A 完成一周，B 完成两周',mass:'A 完成一周，B 完成半周'})[test]:g.a.helix?'一周前进 '+qty(g.a.pitch,'length'):'一周用时 '+timeText(t));
   }else if(t>=g.duration){
     if(g.a.helix||g.a.linear){t=g.duration;hold=.65}
     else t=t%g.duration;
   }
  }
  dirty=true;
 }
 render();
 if((playing||move)&&!pending)pending=requestAnimationFrame(loop);
}
function step(direction){seek(t+direction*(g.period||g.duration)/120)}
function zoomBy(n){zoom=clamp(zoom*n,.25,6);invalidate()}
function drag(deltaX,deltaY,from){
 if(remember)remember=null;
 move=null;
 rot=[clamp(from[0]+deltaY*.009,0,Math.PI),from[1],from[2]+deltaX*.009];
 if(view!=='free'){view='free';conditions()}
 invalidate();
}
function guide(){
 resume=playing;play(false);$('principles').showModal();$('principles').scrollTop=0;
}
function restore(){if(resume){resume=false;play(true)}}
function one(){seek(0);stopAt=g.period||g.duration;play(true)}
for(const b of all('[data-mode]'))b.onclick=()=>choose(b.dataset.mode);
for(const b of all('[data-camera]'))b.onclick=()=>changeView(b.dataset.camera);
for(const b of all('[data-pol]'))b.onclick=()=>{if(p.pol!==+b.dataset.pol){p.pol=+b.dataset.pol;recalculate('pol')}};
for(const b of all('[data-bz]'))b.onclick=()=>{if(p.bz!==+b.dataset.bz){p.bz=+b.dataset.bz;p.angle=180-p.angle;recalculate('bz')}};
for(const b of all('[data-layer]'))b.onchange=()=>{layers[b.dataset.layer]=b.checked;if(remember&&!b.checked&&['force','velocity'].includes(b.dataset.layer))leaveForce();invalidate()};
$('test').onchange=e=>{test=e.target.value;recalculate('test');seek(0)};
$('orthogonal').onclick=inspectAngle;
$('dismissRef').onclick=()=>{past=null;conditions();invalidate()};
$('reset').onclick=reset;$('play').onclick=()=>play(!playing);
$('start').onclick=()=>seek(0);$('step').onclick=()=>step(1);
$('cycle').onclick=one;$('scrub').oninput=e=>seek(g.duration*Number(e.target.value)/7200);
$('rate').onchange=e=>{rate=Number(e.target.value);last=0;invalidate()};
$('slow').onclick=()=>{
 const options=[...$('rate').options].map(o=>+o.value).reverse();
 rate=options.find(r=>fastest()*r<=2)||.1;
 $('rate').value=String(rate);last=0;invalidate()
};
$('smaller').onclick=()=>zoomBy(1/1.19);$('larger').onclick=()=>zoomBy(1.19);
$('scaleLock').onclick=()=>{
 if(lock){lock=0;zoom=1}
 else if(modelView){lock=modelView.V.scale;zoom=1}
 conditions();invalidate()
};
$('fit').onclick=focus;$('refit').onclick=focus;
$('toFront').onclick=()=>changeView('front');$('toSide').onclick=()=>changeView('side');
$('decompose').onclick=guide;$('learn').onclick=guide;
$('closeGuide').onclick=()=>$('principles').close();$('principles').onclose=restore;
$('principles').onclick=e=>{if(e.target===$('principles')){
 const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close()
}};
if(!document.fullscreenEnabled)$('fullscreen').hidden=true;
$('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{$('fullscreen').hidden=true}};
canvas.onpointerdown=e=>{
 if(e.button!==0||touch)return;
 canvas.setPointerCapture(e.pointerId);touch={id:e.pointerId,x:e.clientX,y:e.clientY,from:rot.slice()};
};
canvas.onpointermove=e=>{
 if(!touch||touch.id!==e.pointerId)return;
 const x=e.clientX-touch.x,y=e.clientY-touch.y;
 if(Math.abs(x)+Math.abs(y)<2)return;drag(x,y,touch.from)
};
canvas.onlostpointercapture=()=>touch=null;canvas.ondblclick=focus;
canvas.addEventListener('wheel',e=>{
 if(innerWidth<=960&&!e.ctrlKey)return;
 e.preventDefault();zoomBy(e.deltaY<0?1.09:1/1.09)
},{passive:false});
document.addEventListener('keydown',e=>{
 if($('principles').open||e.altKey||e.ctrlKey||e.metaKey||e.target.matches('input,select'))return;
 if(e.code==='Space'&&!e.target.closest('button')){e.preventDefault();play(!playing)}
 if(e.key==='Home'){e.preventDefault();seek(0)}
 if(e.key==='End'){e.preventDefault();seek(g.duration)}
 if(e.code==='Comma'||e.code==='Period'){e.preventDefault();step(e.code==='Comma'?-1:1)}
 if(e.target===canvas&&e.key.startsWith('Arrow')){
  e.preventDefault();drag(e.key==='ArrowRight'?12:e.key==='ArrowLeft'?-12:0,e.key==='ArrowUp'?-12:e.key==='ArrowDown'?12:0,rot)
 }
});
document.addEventListener('visibilitychange',()=>{last=0;if(document.hidden){cancelAnimationFrame(pending);pending=0}else invalidate()});
const ob=new ResizeObserver(invalidate);
for(const s of all('canvas'))ob.observe(s);window.addEventListener('resize',invalidate);
if(document.fonts)document.fonts.ready.then(()=>{display.cache=null;invalidate()});
const hashes={'#circle':'circle','#line':'line','#pair':'pair','#helix':'helix'};
if(hashes[location.hash])choose(hashes[location.hash]);
conditions();play(playing);
})();
