/* SI units throughout the equations. Inputs in u, e, T, km/s and degrees.
   Observer at +z, x right and y up. 'pol' is the sign of q and 'bz' the sign of Bz. */
(function (global) {
  'use strict';
  const e = 1.602176634e-19, u = 1.66053906892e-27, tau = 2 * Math.PI;
  const defaults = Object.freeze({mass:2, charge:1, pol:1, bz:-1, field:.20, speed:500, angle:90});
  function orbit(input = {}) {
    const p = {...defaults, ...input};
    const m=p.mass*u, q=p.pol*p.charge*e, B=p.bz*p.field, v=p.speed*1000;
    const a=p.angle*Math.PI/180, vx=(p.angle===0||p.angle===180)?0:v*Math.sin(a);
    const vz=p.angle===90?0:p.bz*v*Math.cos(a);
    const w=Math.abs(q*B/m), turn=-p.pol*p.bz;
    const linear=w===0||vx===0, helix=!linear && vz!==0;
    const radius=linear?null:vx/w, period=linear?null:tau/w;
    const pitch=linear?null:Math.abs(vz)*period, force=Math.abs(q*B)*vx;
    const duration=linear?0.65e-6:period*(helix?3:1);
    // Coordinates measured from the guiding axis. All launches have the same azimuth.
    function state(t) {
      if (linear) return {pos:[vx*t,0,vz*t], vel:[vx,0,vz], f:[0,0,0], axis:null};
      const c=Math.cos(w*t), s=Math.sin(w*t);
      return {pos:[radius*s,-turn*radius*c,vz*t], vel:[vx*c,turn*vx*s,vz],
        f:[-force*s,turn*force*c,0], axis:[0,0,vz*t]};
    }
    return {p,m,q,B,v,vx,vz,w,turn,linear,helix,radius,period,pitch,force,duration,state};
  }
  function quantities(value,kind,digits=3) {
    if(value===null||!Number.isFinite(value)) return '—';
    const abs=Math.abs(value);
    const table={
      length:[[1,'m'],[1e-2,'cm'],[1e-3,'mm'],[1e-6,'μm']],
      time:[[1e-3,'ms'],[1e-6,'μs'],[1e-9,'ns']],
      force:[[1e-12,'pN'],[1e-15,'fN'],[1e-18,'aN']]
    }[kind];
    if(!abs) return '0 '+({length:'cm',time:'μs',force:'N'}[kind]);
    const [k,unit]=table.find(([k])=>abs>=k)||table[table.length-1];
    const x=value/k;
    return Number(x.toPrecision(digits))+' '+unit;
  }
  const api={e,u,tau,defaults,orbit,quantities};
  if(typeof module==='object'&&module.exports)module.exports=api;
  else global.Physics=api;
})(globalThis);
