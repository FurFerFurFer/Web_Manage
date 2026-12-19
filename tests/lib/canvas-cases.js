/* Synthetic FILES data, including real picture bytes. Never let an export reach Downloads. */
'use strict';
const assert=require('node:assert/strict');
module.exports=async function canvasCases(t,{openFiles,openMarked,filesOpen,markStroke,realErrors,
  FILES_OTHER,FILES_RAW,FILES_REC,MARK_RECS,MARK_HLS,MARK_SHA,MARK_HASH,dirLanded,sleep}){
  const sheet='[data-canvas-page="1"] [data-files-marks]';
  const has=(p,s)=>p.waitFor(sel=>!!document.querySelector(sel),{args:[s],timeout:14000,message:s});
  const click=async(p,s)=>{
    await has(p,s);
    const ok=await p.evaluate(sel=>{const el=document.querySelector(sel);if(!el||el.disabled)return false;el.click();return true;},s);
    assert.ok(ok,s);
  };
  const saved=async(p,fn)=>{
    const raw=await p.evaluate(FILES_RAW);
    await fn();await dirLanded(p,raw,'saved new version');
    await has(p,'[data-canvas-saved="true"]');
  };
  const read=(p,id)=>p.evaluate(async id=>{
    const db=TrackStorage.loadDB(),r=db.slots[0].files.find(r=>id?r.id===id:r.kind==='canvas');
    const blob=await TrackFileStore.fetchBlob(r.notebook||r);
    return r.notebook?TrackCanvas.unpack(blob,r.kind!=='canvas'&&!r.trackPDF):TrackCanvas.embedded(blob);
  },id||'');
  const tool=(p,k)=>click(p,'[data-canvas-tool="'+k+'"]');
  const close=p=>click(p,'dialog [aria-label="Close"]');
  const upload=(p,name,key)=>p.evaluate((name,key)=>{
    const dt=new DataTransfer(),el=document.querySelector('[data-files-input]');
    dt.items.add(new File([window.exportsTest[key]||'{}'],name));
    el.files=dt.files;el.dispatchEvent(new Event('change',{bubbles:true}));
    return true;
  },name,key);
  async function prepare(p){
    await p.evaluate(()=>{
      window.exportsTest={};
      document.addEventListener('click',e=>{if(e.target.closest('a[download]'))e.preventDefault();},true);
      return true;
    });
  }
  async function generate(p,key){
    await p.waitFor(()=>!!document.querySelector('[data-canvas-generate]:enabled,dialog [role=alert]'),{message:'export preview'});
    const err=await p.evaluate(()=>document.querySelector('dialog [role=alert]')?.textContent||'');
    assert.equal(err,'');
    await click(p,'[data-canvas-generate]');
    await p.waitFor(()=>!!document.querySelector('[data-canvas-download],dialog [role=alert]'),{timeout:18000,message:'exported file'});
    return p.evaluate(async key=>{
      const a=document.querySelector('[data-canvas-download]');if(!a)throw Error(document.querySelector('dialog [role=alert]').textContent);
      const blob=await (await fetch(a.href)).blob();
      window.exportsTest[key]=blob;
      if(blob.type.startsWith('image/')){
        const im=await createImageBitmap(blob);
        return [blob.type,im.width,im.height];
      }
      return blob.type==='application/pdf'?TrackCanvas.embedded(blob):TrackCanvas.unpack(blob);
    },key);
  }
  await t.test('FILES Canvas: fixed-width pen, highlight, photo, text, erase, history, pages, filtered export and editable reimport',async()=>{
    const p=await openFiles({files:[]});
    try{
      await prepare(p);
      const others=await p.evaluate(FILES_OTHER);
      await click(p,'[data-files-new-canvas]');await has(p,sheet);await has(p,'[data-canvas-saved=true]');
      await saved(p,()=>markStroke(p,'pen',sheet,[.16,.16],[.77,.16]));
      let book=await read(p);
      assert.equal(book.pages[0].lined,true);
      assert.equal(book.pages[0].h,1000*297/210);
      assert.deepEqual(book.pages[0].items.map(o=>[o.type,o.w,!!o.pressure]),[['pen',4,false]]);
      await tool(p,'eraser');await click(p,'[data-canvas-eraser="partial"]');
      await saved(p,()=>markStroke(p,'mouse',sheet,[.4,.1],[.4,.21]));
      assert.equal((await read(p)).pages[0].items.length,2);
      await saved(p,()=>click(p,'[data-canvas-undo]'));assert.deepEqual(await read(p),book);
      await saved(p,()=>click(p,'[data-canvas-redo]'));
      await saved(p,()=>click(p,'[data-canvas-undo]'));
      await tool(p,'hl');await saved(p,()=>markStroke(p,'mouse',sheet,[.17,.21],[.69,.21]));
      await tool(p,'add');await has(p,'[data-canvas-photo]');
      await saved(p,()=>p.evaluate(async()=>{
        const el=document.querySelector('[data-canvas-photo]'),c=document.createElement('canvas');
        c.width=300;c.height=120;const ctx=c.getContext('2d');ctx.fillStyle='teal';ctx.fillRect(5,5,290,115);
        const dt=new DataTransfer();dt.items.add(new File([await new Promise(r=>c.toBlob(r))],'table.png',{type:'image/png'}));
        el.files=dt.files;el.dispatchEvent(new Event('change',{bubbles:true}));return true;
      }));
      await saved(p,()=>markStroke(p,'mouse',sheet,[.4,.26],[.48,.30]));
      await tool(p,'text');await markStroke(p,'mouse',sheet,[.25,.34],[.26,.34],1);
      await has(p,'dialog textarea');
      await p.evaluate(()=>{
        const el=document.querySelector('dialog textarea');
        Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(el,'ไทย · Biology');
        el.dispatchEvent(new Event('input',{bubbles:true}));return true;
      });
      await saved(p,()=>click(p,'[data-canvas-apply]'));
      book=await read(p);
      assert.deepEqual(book.pages[0].items.map(o=>o.type),['pen','highlight','image','text']);
      assert.ok(book.pages[0].items[2].x>230);
      assert.equal(book.pages[0].items[3].value,'ไทย · Biology');
      assert.doesNotMatch(await p.evaluate(FILES_RAW),/data:image|Biology/);
      await saved(p,()=>click(p,'[data-canvas-append]'));
      await click(p,'[data-canvas-pages]');await sleep(100);
      await saved(p,()=>click(p,'[data-canvas-page-action="up"]'));
      assert.equal((await read(p)).pages[1].id,book.pages[0].id);
      let raw=await p.evaluate(FILES_RAW);
      p.rejectDialogs=true;
      await click(p,'[data-canvas-page-action="delete"]');
      p.rejectDialogs=false;
      assert.equal(await p.evaluate(FILES_RAW),raw);
      await click(p,'[data-canvas-jump="2"]');await sleep(100);
      await click(p,'[data-canvas-export]');await click(p,'[data-canvas-include="writing"]');await click(p,'[data-canvas-include="pictures"]');
      const filtered=await generate(p,'pdf');
      assert.deepEqual(filtered.pages[1].items.map(o=>o.type),['highlight','text']);
      assert.deepEqual(filtered.assets,{});
      await click(p,'[data-canvas-format="trackcanvas"]');
      const native=await generate(p,'native');assert.deepEqual(native,await read(p));
      for(const fmt of ['png','jpg']){
        await click(p,'[data-canvas-format="'+fmt+'"]');
        assert.deepEqual(await generate(p,fmt),[fmt==='png'?'image/png':'image/jpeg',2000,2829]);
      }
      await close(p);assert.equal(await p.evaluate(FILES_RAW),raw);
      await click(p,'[data-files-back]');
      await upload(p,'damaged.trackcanvas','bad');await sleep(180);assert.equal(await p.evaluate(FILES_RAW),raw);
      for(const [name,key,want] of [['copy.trackcanvas','native',native],['answers.pdf','pdf',filtered]]){
        raw=await p.evaluate(FILES_RAW);await upload(p,name,key);await dirLanded(p,raw,'uploaded '+name);
        const id=await p.evaluate(name=>TrackStorage.loadDB().slots[0].files.find(r=>r.name===name).id,name);
        await filesOpen(p,id);await has(p,sheet);assert.deepEqual(await read(p,id),want);
        await saved(p,()=>markStroke(p,'mouse',sheet,[.1,.2],[.7,.2]));
        assert.equal((await read(p,id)).pages[0].items[0].type,'pen');
        await click(p,'[data-files-back]');
      }
      assert.equal(await p.evaluate(FILES_OTHER),others);
      assert.deepEqual(realErrors(p),[]);
    }finally{await p.close();}
  });
  await t.test('FILES Canvas: phone touch, cancelled object deletion and a refused revision keep the previous copy recoverable',async()=>{
    const p=await openFiles({files:[],viewport:[390,844]});
    try{
      await click(p,'[data-files-new-canvas]');await has(p,sheet);
      await saved(p,()=>markStroke(p,'touch',sheet,[.2,.2],[.7,.2]));
      const first=await read(p),raw=await p.evaluate(FILES_RAW);
      assert.equal(first.pages[0].items[0].type,'pen');
      await tool(p,'lasso');await markStroke(p,'mouse',sheet,[.4,.2],[.4,.2],1);
      p.rejectDialogs=true;
      await click(p,'.tc-actions button[aria-label=Delete]');
      p.rejectDialogs=false;
      assert.equal(await p.evaluate(FILES_RAW),raw);
      await tool(p,'pen');
      await p.evaluate(()=>{window.originalWrite=TrackStorage.saveDB;TrackStorage.saveDB=()=>false;return true;});
      await markStroke(p,'touch',sheet,[.2,.27],[.7,.27]);
      await has(p,'.tc-error [aria-label=Retry]');
      assert.equal(await p.evaluate(FILES_RAW),raw);
      assert.deepEqual(await read(p),first);
      await p.evaluate(()=>{TrackStorage.saveDB=window.originalWrite;return true;});
      await saved(p,()=>click(p,'.tc-error [aria-label=Retry]'));
      assert.equal((await read(p)).pages[0].items.length,2);
      assert.deepEqual(realErrors(p),[]);
    }finally{await p.close();}
  });
  await t.test('FILES Canvas: a locked stroke can be tapped to unlock and move it again',async()=>{
    const p=await openFiles({files:[]});
    try{
      await click(p,'[data-files-new-canvas]');await has(p,sheet);
      await saved(p,()=>markStroke(p,'mouse',sheet,[.1,.23],[.65,.23]));
      const pick=()=>markStroke(p,'mouse',sheet,[.35,.23],[.35,.23],1);
      await tool(p,'lasso');await pick();
      await saved(p,()=>click(p,'.tc-actions [aria-label=Lock]'));
      await tool(p,'eraser');
      await markStroke(p,'mouse',sheet,[.35,.18],[.35,.3]);
      assert.equal((await read(p)).pages[0].items[0].locked,true);
      await tool(p,'lasso');await pick();
      assert.ok(await p.evaluate(()=>!!document.querySelector('.tc-actions [aria-label=Unlock]')),'a locked stroke is selectable');
      await saved(p,()=>click(p,'.tc-actions [aria-label=Unlock]'));
      await saved(p,()=>markStroke(p,'mouse',sheet,[.35,.23],[.46,.3]));
      assert.ok((await read(p)).pages[0].items[0].pts[0]>190);
      assert.deepEqual(realErrors(p),[]);
    }finally{await p.close();}
  });
  await t.test('FILES Canvas: page labels stay inside their thumbnails and the controls clear the floating buttons',async()=>{
    const p=await openFiles({files:[]});
    try{
      await click(p,'[data-files-new-canvas]');await has(p,sheet);
      await saved(p,()=>click(p,'[data-canvas-append]'));
      await click(p,'[data-canvas-pages]');await has(p,'[data-canvas-jump="2"]');
      for(const width of [1280,390,320]){
        await p.setViewport(width,860,{mobile:width<=720});await sleep(180);
        const result=await p.evaluate(()=>{
          const box=s=>document.querySelector(s).getBoundingClientRect();
          const a=box('[data-canvas-jump="1"]'),num=box('[data-canvas-jump="1"] span');
          const move=box('[data-canvas-page-action=down]'),notes=box('#nw-btn');
          return [num.bottom<=a.bottom+1,move.right<notes.left||move.bottom<notes.top];
        });
        assert.deepEqual(result,[true,true],'thumbnail number and page controls fit at '+width);
      }
      assert.deepEqual(realErrors(p),[]);
    }finally{await p.close();}
  });
  await t.test('FILES Canvas: writing on an empty note exports without the editor hint',async()=>{
    const p=await openFiles({files:[{kind:'note',id:'draft',name:'Draft.md',text:''}]});
    try{
      await prepare(p);await filesOpen(p,'draft');await click(p,'[data-files-mode="preview"]');await has(p,'[data-files-preview="empty"]');
      await tool(p,'pencil');await has(p,'.tc-layer[data-files-marks="1"]');
      await saved(p,()=>markStroke(p,'mouse','.tc-layer[data-files-marks="1"]',[.23,.14],[.6,.18]));
      await click(p,'[data-canvas-export]');
      const b=await generate(p,'pdf');
      assert.equal(b.pages[0].items[0].type,'pencil');
      assert.equal(b.pages[0].background,undefined);
      assert.deepEqual(realErrors(p),[]);
    }finally{await p.close();}
  });
  for(const id of ['m-pdf','m-png','m-note'])await t.test('FILES Canvas: overlay and export preserve the original '+id,async()=>{
    const {page:p,sums}=await openMarked({view:id==='m-note'?null:id,files:MARK_RECS({pdf:{highlights:MARK_HLS()}})});
    try{
      await prepare(p);
      if(id==='m-note')await filesOpen(p,id,'[data-files-preview="html"]');
      const before=await p.evaluate(FILES_REC,id);
      await tool(p,'pencil');await has(p,'.tc-layer[data-files-marks="1"]');
      await saved(p,()=>markStroke(p,'mouse','.tc-layer[data-files-marks="1"]',[.25,.16],[.64,.16]));
      const {notebook,...after}=await p.evaluate(FILES_REC,id);
      assert.ok(notebook);assert.deepEqual(after,before);
      await click(p,'[data-canvas-export]');
      const pdf=await generate(p,'pdf');
      assert.ok(pdf.pages[0].background);
      assert.equal(pdf.pages[0].items.at(-1).type,'pencil');
      if(id==='m-pdf'){
        assert.equal(pdf.pages[0].pt,200);assert.equal(pdf.pages.length,2);
        assert.ok(pdf.pages[0].items.some(o=>o.type==='highlight'));
        assert.deepEqual(await p.evaluate(async()=>{
          const doc=await pdfjsLib.getDocument({data:new Uint8Array(await exportsTest.pdf.arrayBuffer())}).promise;
          const pg=await doc.getPage(1),vp=pg.getViewport({scale:1});
          const c=document.createElement('canvas');c.width=vp.width;c.height=vp.height;
          await pg.render({canvasContext:c.getContext('2d'),viewport:vp}).promise;
          return [doc.numPages,vp.width,vp.height,Object.keys(await doc.getAttachments())];
        }),[2,200,260,['Notebook.trackcanvas']]);
      }
      await click(p,'[data-canvas-include="source"]');
      assert.deepEqual((await generate(p,'answer')).assets,{});
      await close(p);
      if(id!=='m-note')assert.equal(await p.evaluate(MARK_HASH,id,MARK_SHA.toString()),sums[id==='m-pdf'?'pdf':'png']);
      assert.deepEqual(realErrors(p),[]);
    }finally{await p.close();}
  });
};
