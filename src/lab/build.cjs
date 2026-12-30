'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(path.resolve(__dirname,f),'utf8').replace(/^\uFEFF/,'').replace(/\r\n/g,'\n');
const out=path.resolve(__dirname,'../../index.html');
let doc=read('lab.html');
const sources={STYLE:'lab.css',PHYSICS:'../physics.js',MOTION:'kinematics.js',VIEW:'view.js',CONTROLS:'lab.js'};
for(const [k,f] of Object.entries(sources)){
 const v=read(f),tag='/* '+k+' */';
 assert.equal(doc.split(tag).length,2);
 if(k!=='STYLE')new Function(v);
 doc=doc.replace(tag,()=>v);
}
const formulas=JSON.parse(read('../formulas.json'));
doc=doc.replace(/\[\[(\w+)\]\]/g,(_,k)=>{
 const {svg,tex}=formulas[k];return svg.replace('role="img"','role="img" aria-label="'+tex+'"');
});
assert(!/(src|href)="(?:https?:|\/\/)/.test(doc));
fs.mkdirSync(path.dirname(out),{recursive:true});
fs.writeFileSync(out,doc);
console.log(path.basename(out),Buffer.byteLength(doc),'bytes');
