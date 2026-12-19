/* The editing session is tied to a FILES record in its original slot. A
   notebook revision is immutable. Only a matching predecessor can publish it. */
(function(global) {
  'use strict';
  const F=global.TrackFiles, FS=global.TrackFileStore, C=global.TrackCanvas, R=global.TrackCanvasRender;
  const {useRef,useState,useEffect}=global.React;
  const mint=()=>global.TrackStorage.newId();
  const pending=new Map(), drafts=new Map();
  // The viewer may close before an IndexedDB transaction finishes. A refused
  // save must remain recoverable even after leaving FILES and returning.
  const inFlight=new Set();
  global.addEventListener('beforeunload',e=>{
    if(inFlight.size||drafts.size){e.preventDefault();e.returnValue='';}
  });
  function uploads(records) {
    const result=records.slice();
    for(const r of records){
      const n=F.notebookOf(r);
      if(n)result.push({...n,kind:'file',name:F.splitName(r.name).base+'.trackcanvas',mime:C.mime});
    }
    return result;
  }
  function schedule(slotId,rec) {
    const rev=F.notebookOf(rec);
    if(!rev || rev.driveId)return;
    const key=slotId+'/'+rec.id;
    clearTimeout(pending.get(key));
    pending.set(key,setTimeout(async()=>{
      pending.delete(key);
      try{
        await FS.ensureQueued(slotId,uploads([rec]));
        await FS.startQueue();
      } catch(_) { /* The next FILES mount also recovers unqueued local versions. */ }
    },5000));
  }
  function referenced(id){
    const db=global.TrackStorage.loadDB();
    return global.TrackStorage.dbBlocked() || !Array.isArray(db.slots) || db.slots.some(s=>F.notebookOwner(s.files,id));
  }
  // Never remove a version still referenced by another workspace (including an import).
  function retire(old,deleted=false) {
    if(old && !referenced(old.id)){
      // Confirmed snapshots remain recoverable in Drive. Never trash an original on autosave.
      FS.forget(deleted?old:{id:old.id}).catch(()=>{});
    }
  }
  async function keep(b,layer) {
    const blob=C.pack(b,layer);
    if(blob.size>512*1024*1024)throw new Error('Canvas exceeds the 512 MB limit.');
    const n={id:'canvas-'+mint(),size:blob.size,mime:C.mime,pages:b.pages.length};
    await FS.keepLocal(n.id,blob);
    return n;
  }
  async function create(files,folderId,write,slotId) {
    const notebook=await keep(C.book([C.page(mint())]),false);
    const rec=F.newCanvas({id:mint(),parentId:folderId,now:Date.now(),notebook,
      name:F.uniqueName(files,folderId,'Untitled.trackcanvas')});
    const saved=write(list=>F.withAdded(list,[rec]));
    if(!Array.isArray(saved)){await FS.dropLocal(notebook.id);throw new Error('Could not save the new Canvas.');}
    schedule(slotId,rec);
    return rec.id;
  }
  async function inspect(file){
    const ext=F.extOf(file.name);
    let b=null;
    if(ext==='.trackcanvas') b=await C.unpack(file);
    else if(F.typeOf(file.name,file.type)==='pdf') b=await C.embedded(file);
    if(b)for(const src of Object.values(b.assets))await R.loadImage(src);
    return b;
  }

  function useBook(rec,props){
    const isCanvas=F.typeOfRecord(rec)==='canvas', rev=F.notebookOf(rec);
    const key=JSON.stringify([props.slotId,rec.id]);
    const [data,setData]=useState(()=>C.book());
    const [loaded,ready]=useState(!rev&&!isCanvas&&!rec.notebook);
    const [error,fail]=useState('');
    const [busy,saving]=useState(false);
    const [attempt,retry]=useState(0);
    const [selection,select]=useState(null);
    const [dialog,show]=useState(null);
    const [settings,change]=useState({pen:4,hl:20,pencil:3,eraser:14,partial:false});
    const [,refresh]=useState(0),stylus=useRef(false);
    const state=useRef({rev:rev?.id||null,data,writing:false,undo:[],redo:[]}).current;
    state.props=props;
    const bump=()=>refresh(t=>t+1);

    useEffect(()=>{
      let here=true;
      const current=rev?.id||null;
      if(state.writing || (loaded&&current===state.rev&&!drafts.has(key)))return;
      const draft=drafts.get(key);
      if(draft){
        state.data=draft.data;state.rev=draft.rev;setData(draft.data);ready(true);
        fail('Unsaved edits. Retry or export a copy before leaving.');return;
      }
      ready(false);fail('');
      async function read(){
        if(rec.notebook!==undefined&&!rev)throw new Error('Unreadable Canvas reference.');
        if(rev)return C.unpack(await FS.fetchBlob(rev),!isCanvas);
        if(rec.trackPDF)return C.embedded(await FS.fetchBlob(rec));
        if(isCanvas)throw new Error('This Canvas has no saved pages.');
        return C.book();
      }
      read().then(b=>{
        if(!here||state.writing)return;
        if(!b)throw new Error('The PDF does not have a Track attachment.');
        state.data=b;state.rev=current;state.undo=[];state.redo=[];select(null);setData(b);ready(true);
        // Refuse an edit dialog opened on a previous version.
        show(prev=>prev?.kind==='text'||prev?.kind==='crop'?null:prev);
      }).catch(e=>{if(here)fail(e.message||'Could not open Canvas.');});
      return ()=>{here=false;};
    },[rev?.id,rev?.driveId,rec.driveId,attempt]);

    async function flush(){
      if(state.writing)return;
      state.writing=true;inFlight.add(state);saving(true);fail('');
      try{
        let snapshot;
        do{
          snapshot=state.data;
          const revision=await keep(snapshot,!isCanvas);
          let before;
          const saved=state.props.write(list=>{
            before=F.notebookOf(F.recordOf(list,rec.id));
            return F.withNotebook(list,rec.id,state.rev,revision,Date.now());
          },false);
          if(!Array.isArray(saved)){
            await FS.dropLocal(revision.id);
            throw new Error(saved===false?'Storage refused the save. Retry or export a copy.':
              'This document changed elsewhere. Export your copy to keep both versions.');
          }
          state.rev=revision.id;
          drafts.delete(key);
          retire(before);
          schedule(props.slotId,F.recordOf(saved,rec.id));
        }while(snapshot!==state.data);
      }catch(e){
        drafts.set(key,{data:state.data,rev:state.rev});
        fail(e.message||'Save failed. Export a copy before leaving.');
      }finally{
        state.writing=false;inFlight.delete(state);saving(false);
      }
    }
    function remember(entry){
      state.undo.push(entry); if(state.undo.length>60)state.undo.shift();
      state.redo=[];bump();
    }
    function changeDoc(next,history=true){
      if(!loaded||next===state.data)return;
      const clean=C.compact(next);
      const assets=state.data.assets;
      if(Object.keys(assets).length===Object.keys(clean.assets).length &&
        Object.keys(assets).every(id=>assets[id]===clean.assets[id]))clean.assets=assets;
      if(history)remember({before:state.data,after:clean});
      state.data=clean;setData(clean);flush();
    }
    function savedPage(n,d=state.data){
      return isCanvas?d.pages[n-1]:d.pages.find(p=>p.id==='source-'+n);
    }
    const cache=useRef(new Map()).current;
    function sheet(m,n,h){
      const old=savedPage(n);
      if(isCanvas)return old;
      const c=cache.get(n);
      if(c&&c.old===old&&Math.abs(c.h-h)<.1&&(c.hl===rec.highlights||JSON.stringify(c.hl)===JSON.stringify(rec.highlights))){
        c.hl=rec.highlights;return c.p;
      }
      const p=R.legacy(m,n,h,old);
      cache.set(n,{old,hl:rec.highlights,h,p});return p;
    }
    function update(p,assets={}) {
      const d=state.data;
      const pages=d.pages.slice(),i=pages.findIndex(x=>x.id===p.id);
      if(i<0&&isCanvas)return;
      if(i<0)pages.push(p);else pages[i]=p;
      changeDoc({...d,pages,assets:{...d.assets,...assets}});
    }
    function legacy(fn){
      let before,after;
      const saved=props.write(list=>{
        before=F.recordOf(list,rec.id)?.highlights;
        const next=fn(list);
        after=F.recordOf(next,rec.id)?.highlights;
        return next;
      });
      if(Array.isArray(saved)&&before!==after)remember({legacy:true,before,after});
      return saved;
    }
    function undo(forward=false){
      const from=forward?state.redo:state.undo,to=forward?state.undo:state.redo,entry=from.at(-1);
      if(!entry)return;
      const target=forward?entry.after:entry.before;
      if(entry.legacy){
        const expected=forward?entry.before:entry.after;
        const r=props.write(list=>F.withInkSnapshot(list,rec.id,expected,target));
        if(!Array.isArray(r)){props.say('Ink has changed. This step cannot be replayed safely.');return;}
      }else changeDoc(target,false);
      from.pop();to.push(entry);select(null);bump();
    }
    return {isCanvas,stylus,rec,props,data,loaded,error,busy,canUndo:!!state.undo.length,canRedo:!!state.redo.length,
      undo,changeDoc,update,sheet,savedPage,legacy,selection,select,dialog,show,settings,change,
      retry:()=>loaded?flush():retry(i=>i+1),id:mint,latest:()=>state.data};
  }
  global.TrackCanvasStore={useBook,keep,retire,uploads,create,inspect,schedule};
})(window);
