"""Reference check of the offline laboratory against independent equations of motion.
Run from anywhere with Python 3.11+, NumPy, SciPy and Node on PATH.
"""
from pathlib import Path
from subprocess import check_output
import json, math
import numpy as np
from scipy.integrate import solve_ivp
here=Path(__file__).resolve().parents[1]/'src/lab'
# Request only model quantities, then independently integrate dp/dt=v, m dv/dt=q(v x B).
js=r"""
const M=require('./kinematics.js');
const rows=[];
for(const angle of [0,1,12,43,70,89,90,91,110,168,179,180])
for(const bz of [-1,1])for(const pol of [-1,1])
for(const [field,speed,mass,charge] of [[.2,500,2,1],[0,525,1.5,2],[.01,1000,6,1],[.8,100,1,3]]){
 const p={angle,bz,pol,field,mass,charge,speed},m=M.series(p).a;
 rows.push({p,force:m.force,r:m.radius,T:m.period,h:m.pitch,d:m.duration,
   data:Array.from({length:31},(_,i)=>{let x=m.at(m.duration*i/30);return [...x.pos,...x.vel,...x.f]})})
}
let worst=0,n=0,reverse=0;
for(let angle=1;angle<180;angle++)for(const pol of [-1,1])for(const bz of [-1,1]){
 const m=M.series({angle,pol,bz}).a;
 const flipped=M.series({angle:180-angle,pol,bz:-bz}).a;
 reverse=Math.max(reverse,M.norm(M.add(m.at(0).vel,M.mul(flipped.at(0).vel,-1)))/m.v);
 for(let x=0;x<=100;x++){
   const t=x/100*m.duration,L=M.lens(M.forceView(m,t)),s=m.at(t);
   const v=L.vec(M.unit(s.vel)),f=L.vec(M.unit(s.f));
   worst=Math.max(worst,M.norm(M.add(v,[-1,0,0])),M.norm(M.add(f,[0,1,0])));n++
 }
}
const trials=[];
for(const test of ['velocity','mass','field','sign'])for(const bz of [-1,1])for(const pol of [-1,1]){
 const {a,b,duration}=M.series({angle:90,bz,pol},test);
 trials.push({test,bz,pol,startA:a.at(0).pos,startB:b.at(0).pos,fa:a.at(0).f,fb:b.at(0).f,ra:a.radius,rb:b.radius,ta:a.period,tb:b.period,
   pos:Array.from({length:101},(_,i)=>[...a.at(i*duration/100).pos,...b.at(i*duration/100).pos])})
}
console.log(JSON.stringify({rows,n,worst,reverse,trials}));
"""
data=json.loads(check_output(['node','-e',js],cwd=here))
e=1.602176634e-19
u=1.66053906892e-27
assert data['n']==72316 and data['worst']<1e-12 and data['reverse']<1e-12
errors=np.zeros(4)
for row in data['rows']:
    p=row['p']; theta=math.radians(p['angle']);v0=1000*p['speed']
    q=e*p['pol']*p['charge'];B=p['bz']*p['field'];mass=u*p['mass'];om=q*B/mass
    vx=0 if p['angle'] in (0,180) else math.sin(theta)*v0
    vz=0 if p['angle']==90 else math.cos(theta)*p['bz']*v0
    values=np.array(row['data']);r=values[:,:3];v=values[:,3:6];f=values[:,6:9]
    assert math.isclose(row['force'],abs(q*B*vx),rel_tol=1e-12)
    linear=not B or not vx
    if linear:
        assert row['T'] is row['h'] is row['r'] is None
        assert not np.any(f)
        y0=0.
    else:
        T=math.tau/abs(om)
        for key,value in [('T',T),('r',vx/abs(om)),('h',abs(vz)*T)]:
            assert math.isclose(row[key],value,rel_tol=2e-12,abs_tol=1e-18)
        y0=vx/om
        assert abs(np.max(np.abs(np.sum(v*f,axis=1)))/(v0*row['force']))<1e-12
    def rhs(_,a):
        return [*a[3:], om*a[4],-om*a[3],0]
    t=np.linspace(0,row['d'],len(v))
    z=solve_ivp(rhs,[0,t[-1]],[0,y0,0,vx,0,vz],method='DOP853',t_eval=t,rtol=2e-12,atol=2e-14)
    assert z.success
    analytic_force=q*np.cross(v,[0,0,B])
    err=[np.max(np.abs(z.y[:3].T-r)),np.max(np.abs(z.y[3:].T-v))/v0,
         np.max(np.abs(np.linalg.norm(v,axis=1)/v0-1)),np.max(abs(analytic_force-f))]
    errors=np.maximum(err,errors)
assert (errors<[4e-10,1e-10,1e-13,1e-26]).all(),errors
for trial in data['trials']:
    name=trial['test']
    rr,tr,fr={'velocity':(.5,1,.5),'mass':(2,2,1),'field':(.5,.5,2),'sign':(1,1,-1)}[name]
    assert math.isclose(trial['tb']/trial['ta'],tr) and math.isclose(trial['rb']/trial['ra'],rr)
    assert math.isclose(trial['fb'][1]/trial['fa'][1],fr)
    pts=np.array(trial['pos']);a,b=pts[:,:3],pts[:,3:]
    if name=='velocity':
        assert np.max(np.abs(b-.5*a))<1e-14
    else:
        assert not np.any(pts[0])
    if name=='sign':
        assert np.max(np.abs(b-a*[1,-1,1]))<1e-14
    if name=='field':
        assert np.max(np.abs(b[:51]-.5*a[::2]))<1e-14
    if name=='mass':
        assert np.max(np.abs(b[::2]-2*a[:51]))<1e-14
print('PASS',len(data['rows']),'launches,',31*len(data['rows']),'samples. Max |dx| (m), |dv|/speed, relative speed error, |dF| (N):',errors)
print('PASS',data['n'],'face-on camera cases, basis error',data['worst'],'field reversal error',data['reverse'])
print('PASS',len(data['trials']),'paired trials,',len(data['trials'])*101,'common-time samples.')
