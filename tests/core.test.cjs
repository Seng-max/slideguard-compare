const {test}=require('node:test');
const assert=require('node:assert/strict');
const {pair,diff,mixedOrigins}=require('../core');
test('source IDs: strict format, ordinary names ignored, case-insensitive',()=>{
  const a='SG-0123456789ab-0001.png',b='SG-abcdef012345-0002.png';
  assert.equal(mixedOrigins(files(a,a.toUpperCase(),'Slide1.png','x'+b,'SG-abcdef012345-002.png')),false);
  assert.equal(mixedOrigins(files(a,b)),true);
  assert.deepEqual(pair(files(a),files('SG-abcdef012345-0001.png')).map(x=>x.id),['1']);
});
const files=(...args)=>args.map(name=>({name}));
test('numeric page IDs, natural order, Chinese, full-width and missing pages',()=>{
  const result=pair(files('幻灯片10.JPG','幻灯片２.png','幻灯片1.png'),files('Slide02.JPEG','Slide01.png','Slide3.png'));
  assert.deepEqual(result.map(r=>[r.id,r.problem]),[['1',''],['2',''],['3','基准缺页'],['10','现场缺页']]);
});
test('duplicate page numbers, same basenames, unnumbered pages',()=>{
  const r=pair(files('Slide1.png','幻灯片001.jpg','封面.png','封面.png'),files('Slide1.png','封面.jpeg'));
  assert.equal(r.length,2);assert(r.every(x=>x.problem==='页号重复'&&x.x.length===2));
  assert.equal(pair(files('COVER.png'),files('cover.JPG'))[0].problem,'');
});
test('order pairing skips numeric IDs but compares 2 before 10',()=>{
  const r=pair(files('页10.png','页2.png'),files('A.png','B.png'),'order');
  assert.equal(r[0].x[0].name,'页2.png');assert.equal(r[1].y[0].name,'B.png');
});
test('threshold boundary and isolated pixel filtering',()=>{
  const a=new Uint8Array(36),b=a.slice();b[0]=32;
  assert.equal(diff(a,b,3,3,32,false).changed,0);
  assert.equal(diff(a,b,3,3,31,false).changed,1);
  assert.equal(diff(a,b,3,3,31,true).changed,0);
  b.fill(100);assert.equal(diff(a,b,3,3,31,true).changed,9);
});
test('distant regions stay separate, including at grid row boundary',()=>{
  const a=new Uint8Array(100*60*4),b=a.slice();b[99*4]=80;b[100*25*4]=85;
  assert.equal(diff(a,b,100,60,32,false).regions.length,2);
});
