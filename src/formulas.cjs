// Offline vector assets. Run once when equations change, using mathjax-full@3.2.2.
const fs=require('node:fs'),path=require('node:path');
const {mathjax}=require('mathjax-full/js/mathjax.js');
const {TeX}=require('mathjax-full/js/input/tex.js');
const {SVG}=require('mathjax-full/js/output/svg.js');
const {liteAdaptor}=require('mathjax-full/js/adaptors/liteAdaptor.js');
const {RegisterHTMLHandler}=require('mathjax-full/js/handlers/html.js');
const adaptor=liteAdaptor();RegisterHTMLHandler(adaptor);
const html=mathjax.document('',{InputJax:new TeX(),OutputJax:new SVG({fontCache:'none'})});
const equations={
  force:String.raw`\mathbf{F}=q\,\mathbf{v}\times\mathbf{B}`,
  work:'\\mathbf{F}\\cdot\\mathbf{v}=0',
  turn:'|q|vB=\\frac{mv^2}{r}',
  balance:'|q|v_{\\perp}B=\\frac{mv_{\\perp}^{2}}{r}',
  r:'r=\\frac{mv}{|q|B}',
  rh:'r=\\frac{mv_{\\perp}}{|q|B}',
  time:'T=\\frac{2\\pi r}{v}',
  period:'T=\\frac{2\\pi m}{|q|B}',
  total:'T=\\frac{2\\pi r}{v_{\\perp}}=\\frac{2\\pi m}{|q|B}',
  eq:'\\frac{2\\pi\\,(2r)}{2v}=\\frac{2\\pi r}{v}',
  split:'v_{\\perp}=v\\sin\\theta',
  axis:'v_{\\parallel}=v\\cos\\theta',
  pitch:'h= |v_{\\parallel}|\\,T',
  linear:'\\mathbf{F}=\\mathbf{0}',
};
const out={};
for(const [key,tex] of Object.entries(equations)){
 const outer=adaptor.outerHTML(html.convert(tex,{display:true}));
 if(outer.includes('merror')||outer.includes('mtext'))throw Error('Invalid TeX '+tex);
 const svg=outer.slice(outer.indexOf('<svg'),outer.indexOf('</svg>')+6);
 const [, , ,w,h]=svg.match(/viewBox="([^ ]+) ([^ ]+) ([^ ]+) ([^"]+)"/);
 out[key]={tex,w:+w,h:+h,svg};
}
fs.writeFileSync(path.join(__dirname,'formulas.json'),JSON.stringify(out));
console.log('SVG equations',Object.keys(out).length);
