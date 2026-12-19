'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
globalThis.window = globalThis;
require('../scripts/mm-tree-core.js');
require('../scripts/files-core.js');
require('../scripts/canvas-core.js');
const F = globalThis.TrackFiles, C = globalThis.TrackCanvas;
const stroke = {id:'a',type:'pen',c:'#123456',w:4,pts:[0,100,1000,100]};
const image = {id:'b',type:'image',x:20,y:30,w:60,h:110,angle:15,src:'img',crop:[0,.1,.7,.4],group:'grp'};
function sample(){
  const p = C.page('one');
  p.items = [stroke,image,{...stroke,id:'c',type:'highlight'},{...stroke,type:'pencil',id:'d',pressure:[.2,.8]},
    {id:'e',type:'text',x:120,y:300,w:500,h:32,angle:0,value:'ไทย + café',size:22,c:'#000000',align:'right'}];
  p.bookmark = true; p.pins = ['Exam'];
  const two = {...C.page('two',760,false,792),background:'bg'};
  return {...C.book([p,two]),assets:{img:'data:image/png;base64,QQ==',bg:'data:image/jpeg;base64,Qg=='}};
}
test('Canvas native, PDF attachment and plain PDF. JPEG streams, UTF-8 text and xref byte offsets survive',async()=>{
  const b=sample(), native=C.pack(b), result=await C.unpack(native);
  assert.deepEqual(JSON.parse(JSON.stringify(result)),b);
  for(const attachment of [null,native]){
    const writer=C.pdfWriter();
    b.pages.forEach(p=>writer.add(p,40,55,new Blob([new Uint8Array([255,216,255,217])])));
    const pdf=writer.finish(attachment), raw=Buffer.from(await pdf.arrayBuffer()).toString('latin1');
    assert.equal(pdf.type,'application/pdf');
    assert.match(raw,/MediaBox \[0 0 595\.2756 841\.8898\]/);
    const xref=Number(raw.match(/startxref\n(\d+)/)[1]),rows=raw.slice(xref).split('\n');
    assert.equal(rows[0],'xref');
    for(let i=1;i<Number(rows[1].split(' ')[1]);i++)
      assert.ok(raw.slice(+rows[i+2].slice(0,10)).startsWith(i+' 0 obj\n'));
    assert.deepEqual(await C.embedded(pdf),attachment?result:null);
  }
});
test('Every combination of export switches omits excluded bytes, unused assets and navigation, leaving the original intact',async()=>{
  const b=sample(), before=JSON.stringify(b);
  for(let mask=0;mask<64;mask++){
    const opts={navigation:false};
    ['writing','highlights','text','pictures','source','lines'].forEach((k,i)=>opts[k]=!!(mask&(1<<i)));
    const data=await C.unpack(C.pack(C.filter(b,opts)));
    assert.deepEqual(data.pages[0].items.map(x=>x.type),['pen','image','highlight','pencil','text'].filter((_,i)=>opts[['writing','pictures','highlights','writing','text'][i]]));
    assert.equal(data.pages[0].lined,opts.lines);
    assert.equal('pins' in data.pages[0]||'bookmark' in data.pages[0],false);
    assert.equal(!!data.pages[1].background,opts.source);
    assert.equal(!!data.assets.bg,opts.source);
    assert.equal(!!data.assets.img,opts.pictures);
  }
  assert.deepEqual(Object.keys(C.filter(b,{},1,2).assets),['bg']);
  assert.equal(JSON.stringify(b),before);
});
test('Reject bad imports, dangling assets, external resources and duplicate page identities',async()=>{
  for(const breakIt of [b=>b.version++,b=>b.pages.pop()&&b.pages.pop(),b=>b.pages[1].id='one',
    b=>delete b.assets.img,b=>b.assets.img='https://example.invalid/x',b=>b.pages[0].items.push(stroke),
    b=>b.pages[1].covered=[],b=>b.pages[0].items=[{...image,crop:[0,0,2,1]}],b=>b.pages[1].items=[{...stroke,pts:[5]}]]){
    const b=sample();breakIt(b);
    await assert.rejects(C.unpack(new Blob([JSON.stringify(b)])),/Invalid/);
  }
});
test('Whole and Partial protect images and locked ink, cut across a long segment, and preserve the original',()=>{
  const lock={...stroke,id:'locked',locked:true}, items=[image,stroke,lock];
  assert.equal(C.erase(items,400,200,8,false),items);
  assert.deepEqual(C.erase(items,400,100,8,false),[image,lock]);
  const split=C.erase(items,400,100,8,true,()=>'new');
  assert.deepEqual(split.map(o=>o.id),['b','a','new','locked']);
  assert.deepEqual(split[1].pts,[0,100,390,100]);
  assert.deepEqual(split[2].pts,[410,100,1000,100]);
  assert.deepEqual(stroke.pts,[0,100,1000,100]);
  assert.deepEqual(C.transform(stroke,0,0,10,12,.5).pts,[10,62,510,62]);
  assert.equal(C.inside([10,10,100,10,100,130,10,130],50,100),true);
});
test('Only the matching revision can publish. Original metadata, pins and future fields survive stale completions',()=>{
  const rev={id:'canvas-1',size:77,pages:1}, next={...rev,id:'canvas-2'};
  const rec={id:'r',kind:'file',name:'source.pdf',driveId:'source',future:{ok:1},notebook:rev};
  const list=[rec],saved=F.withNotebook(list,'r',rev.id,next,42);
  assert.deepEqual(saved,[{...rec,notebook:next}]);
  assert.equal(F.withNotebook(saved,'r',rev.id,rev,43),saved);
  assert.equal(F.withNotebookUpload(saved,rev.id,'old'),saved);
  assert.deepEqual(F.withNotebookUpload(saved,next.id,'latest'),[{...rec,notebook:{...next,driveId:'latest'}}]);
  assert.equal(F.typeOfRecord(F.newCanvas({id:'r',name:'One',notebook:rev,now:42})),'canvas');
  const hl={id:'z',page:1,w:.02,pts:[.3,.4,.4,.5],color:'yellow',createdAt:1};
  assert.deepEqual(F.scopePages({...rec,highlights:[hl]},'notes',3,[],[
    {id:'source-1',items:[],covered:['z']},{id:'source-3',items:[stroke]}]),[3]);
});
