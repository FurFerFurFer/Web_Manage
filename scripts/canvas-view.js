/* FILES notebook editor, mounted only by the FILES host. */
(function(global) {
  'use strict';
  const {createElement:h,useState,useEffect,useRef,useLayoutEffect}=global.React;
  const F=global.TrackFiles, FS=global.TrackFileStore, C=global.TrackCanvas, R=global.TrackCanvasRender;
  const css=document.createElement('link');
  css.rel='stylesheet';css.href='styles/canvas.css?v=2';document.head.appendChild(css);
  const icons={
    page:'M5 2h10l4 4v16H5z M14 2v5h5 M8 12h8 M8 16h8',
    pen:'M3 21l2-7L16 3q2-2 4 0l1 1q2 2 0 4L10 19z M6 13l5 5 M14 5l5 5 M3 21l4-4',
    pencil:'M3 21l1-6L17 2l5 5L9 20z M4 15l5 5 M6 17l11-11 M14 5l5 5',
    hl:'M2 21h9 M5 18l3-4-2-2 10-10 6 6-10 10-2-2-3 3z M8 10l6 6',
    eraser:'M3 13L14 2q1-1 2 0l6 6-12 13H7l-5-5q-1-1 1-3z M7 9l8 8 M10 21h11',
    text:'M2 5h12 M2 8V5h12v3 M8 5v14 M5 19h6 M14 11h7 M17 8v9q0 3 4 2',
    lasso:'M6 19C-4 13 6 2 16 3s8 15-6 15 M8 17c3 0 3 4-1 4s-3-4 1-4 M7 21l1 2',
    add:'M12 2a10 10 0 1 0 .01 0 M7 12h10 M12 7v10',
    hand:'M7 11V5a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 0 1 3 0v7-5a1.5 1.5 0 0 1 3 0v6-3a1.5 1.5 0 0 1 3 0v7a7 7 0 0 1-12 5L2 13q-1-4 3-2l2 3z',
    undo:'M9 5l-6 6 6 6 M3 11h11q7 0 7 8',
    redo:'M15 5l6 6-6 6 M21 11H10q-7 0-7 8',
    export:'M5 10H3v11h18V10h-2 M12 15V2 M7 7l5-5 5 5',
    pages:'M8 3h13v15H8z M4 6H3v15h13v-1',
    back:'M20 12H4l7-7 M4 12l7 7', close:'M6 6l12 12M18 6L6 18',
    more:'M12 4h.1M12 12h.1M12 20h.1',next:'M9 5l7 7-7 7',
    photo:'M2 4h20v16H2z M2 17l6-6 5 5 3-3 6 6 M15 8a1.1 1.1 0 1 0 .1 0',
    bookmark:'M6 3h12v18l-6-4-6 4z',
    grip:'M9 5h.1M9 12h.1M9 19h.1M15 5h.1M15 12h.1M15 19h.1'
  };
  function icon(name){
    return h('svg',{width:22,height:22,viewBox:'0 0 24 24','aria-hidden':true},
      h('path',{d:icons[name],style:{fill:'none',stroke:'currentColor',strokeWidth:['more','grip'].includes(name)?3:1.7,
        strokeLinecap:'round',strokeLinejoin:'round',strokeDasharray:name==='lasso'?'2 3':undefined}}));
  }
  function btn(label,fn,props={},body=label){
    return h('button',{type:'button',className:'tc-btn',title:label,'aria-label':label,onClick:fn,...props},body);
  }
  const toolBtn=(name,label,fn,props)=>btn(label,fn,props,icon(name));
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  const round=v=>Math.round(v*100)/100;
  const errors=e=>e?.message||'Could not complete this action.';
  const usable=el=>el && !el.closest('input,textarea,select,[contenteditable="true"],[role="dialog"]');
  function enhanced(m,n) {
    const b=m.book;
    return b.isCanvas || !b.loaded || !!b.savedPage(n) || ['hand','lasso','text'].includes(m.mode) ||
      (m.mode==='erase' ? b.settings.partial||b.settings.eraser!==14 :
        m.kind==='pencil'||b.settings[m.kind] !== (m.kind==='pen'?4:20)||
        !(m.kind==='pen'?F.PEN_COLORS:F.COLORS).includes(m.color)||F.marksBytes(b.rec)>F.MARKS_MAX_BYTES-4096);
  }
  // Existing PDFs and notes have a separate layer per source page. Legacy ink
  // joins it only on the first rich edit and is matched by id on future reads.
  function sheetAt(m,n){
    const b=m.book;
    if(b.isCanvas)return b.savedPage(n);
    const el=document.querySelector('[data-files-marks="'+n+'"]');
    const rect=el?.getBoundingClientRect();
    const h=Number(el?.dataset.canvasUnits)||(rect?.width?rect.height/rect.width*1000:b.savedPage(n)?.h);
    return h?b.sheet(m,n,h):null;
  }
  function Paint({page,book,width=1200,overlay=false}) {
    const ref=useRef(null);
    const [error,setError]=useState('');
    useEffect(()=>{
      let current=true;
      R.render(page,book.assets,width,overlay).then(el=>{
        if(!current||!ref.current)return;
        ref.current.width=el.width;ref.current.height=el.height;
        ref.current.getContext('2d').drawImage(el,0,0);setError('');
      }).catch(e=>{if(current)setError(errors(e));});
      return ()=>{current=false;};
    },[page,book.assets,width,overlay]);
    return h(global.React.Fragment,null,h('canvas',{ref,className:'tc-paint','aria-hidden':true,
      style:overlay&&!page.items.some(o=>o.type==='image')?{mixBlendMode:'multiply'}:{}}),error&&h('div',{className:'tc-error'},error));
  }
  const selected=(p,b)=>b.selection?.page===p.id?p.items.filter(o=>b.selection.ids.includes(o.id)):[];
  function choose(b,p,items){
    const groups=items.map(o=>o.group).filter(Boolean);
    b.select(items.length?{page:p.id,ids:p.items.filter(o=>items.includes(o)||groups.includes(o.group)).map(o=>o.id)}:null);
  }
  function hit(o,x,y){
    const [l,t,r,b]=C.bounds(o);
    if(x<l-6||x>r+6||y<t-6||y>b+6)return false;
    // Locking protects an item from edits. Hit testing still needs its shape.
    return !C.stroke(o)||C.erase([o.locked?{...o,locked:false}:o],x,y,6,false).length===0;
  }

  function Layer({tool:m,page:n,ratio,surface}) {
    const b=m.book,p=b.sheet(m,n,ratio*1000);
    const ref=useRef(),live=useRef(),gesture=useRef(null);
    const [preview,setPreview]=useState(null);
    const [loop,setLoop]=useState('');
    const latest=useRef();latest.current={m,p};
    const focused=b.selection?.page===p?.id;
    const view=preview||p;
    const group=focused?selected(view,b):[], bounds=group.length?C.box(group):null;
    useEffect(()=>{
      if(!ref.current)return;
      const target=surface?.current||ref.current.parentElement;
      const avoid=e=>{
        if(gesture.current?.pen || Array.from(e.touches).some(t=>t.touchType==='stylus')) {
          if(e.cancelable)e.preventDefault();
        }
      };
      const start=e=>{
        const {m,p}=latest.current,b=m.book;
        if(!p || !b.loaded || b.dialog || (e.button!==0 && e.pointerType==='mouse') || gesture.current)return;
        const pen=e.pointerType==='pen';
        const rect=ref.current.getBoundingClientRect();
        if(!rect.width||!rect.height||e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)return;
        if(e.pointerType==='touch'&&(!e.isPrimary||b.stylus?.current))return;
        if(!m.mode&&!pen)return;
        if(m.mode==='hand'&&e.pointerType==='touch')return;
        const x=(e.clientX-rect.left)*1000/rect.width,y=(e.clientY-rect.top)*p.h/rect.height;
        e.preventDefault();
        const g={id:e.pointerId,x,y,p,n,pen,rect,mode:m.mode||'draw',items:p.items,points:[x,y],pressure:[e.pressure||.5]};
        if(g.mode==='text'){
          const found=p.items.slice().reverse().find(o=>o.type==='text'&&hit(o,x,y)&&!o.locked);
          b.show({kind:'text',p,item:found,x,y});return;
        }
        if(g.mode==='lasso'){
          let group=selected(p,b),handle=e.target.closest?.('[data-tc-resize]');
          if(handle&&group.length)g.mode='resize';
          else if(group.length&&group.some(o=>hit(o,x,y)))g.mode='move';
          else{
            const found=p.items.slice().reverse().find(o=>hit(o,x,y));
            group=found?p.items.filter(o=>o===found||(found.group&&o.group===found.group)):[];
            choose(b,p,group);if(found)g.mode='move';
          }
          if(group.length) {
            if(group.some(o=>o.locked))return;
            g.group=group;g.box=C.box(group);
          }
        }
        if(g.mode==='hand') {
          g.sc=target.closest('[data-files-scroll]');if(!g.sc)return;
          g.left=g.sc.scrollLeft;g.top=g.sc.scrollTop;
        }
        if(g.mode==='draw'){
          g.o={id:b.id(),type:m.kind==='hl'?'highlight':m.kind,c:R.colour(m.kind,m.color),w:b.settings[m.kind]};
        }
        if(pen)b.stylus.current=true;
        gesture.current=g;
        try{target.setPointerCapture(e.pointerId);}catch(_){}
        if(g.mode==='erase')move(e);
      };
      const move=e=>{
        const g=gesture.current;
        if(!g||g.id!==e.pointerId)return;
        const {m}=latest.current,b=m.book,p=g.p;
        const rect=g.rect;
        e.preventDefault();
        if(g.mode==='hand'){
          g.sc.scrollLeft=g.left+rect.left+g.x*rect.width/1000-e.clientX;
          g.sc.scrollTop=g.top+rect.top+g.y*rect.height/p.h-e.clientY;return;
        }
        const events=e.getCoalescedEvents?.();
        for(const a of events?.length?events:[e]){
          const x=round(clamp((a.clientX-rect.left)*1000/rect.width,0,1000)),y=round(clamp((a.clientY-rect.top)*p.h/rect.height,0,p.h));
          const lastX=g.points.at(-2),lastY=g.points.at(-1),dist=Math.hypot(x-lastX,y-lastY);
          if(dist<.2 && g.mode!=='erase')continue;
          g.points.push(x,y);g.pressure.push(a.pressure||.5);
          if(g.mode==='erase'){
            const r=b.settings.eraser,k=Math.max(1,Math.ceil(dist/r));
            for(let i=1;i<=k;i++)g.items=C.erase(g.items,lastX+(x-lastX)*i/k,lastY+(y-lastY)*i/k,r,b.settings.partial,b.id);
          }
          if(g.mode==='move'||g.mode==='resize'){
            const [l,t,r,d]=g.box,scale=g.mode==='resize'?clamp(Math.hypot(x-l,y-t)/Math.max(1,Math.hypot(g.x-l,g.y-t)),.1,Math.min(12,(1000-l)/(r-l),(p.h-t)/(d-t))):1;
            const dx=g.mode==='move'?clamp(x-g.x,-l,1000-r):0,dy=g.mode==='move'?clamp(y-g.y,-t,p.h-d):0;
            g.items=p.items.map(o=>g.group.includes(o)?C.transform(o,l,t,dx,dy,scale):o);
          }
        }
        if(g.mode==='draw'){
          const ctx=live.current.getContext('2d');
          ctx.setTransform(live.current.width/1000,0,0,live.current.height/p.h,0,0);ctx.clearRect(0,0,1000,p.h);
          R.path(ctx,{...g.o,pts:g.points,pressure:g.pen&&m.kind==='pencil'?g.pressure:undefined});
        }else if(g.mode==='lasso')setLoop(g.points.join(' '));
        else setPreview({...p,items:g.items});
      };
      const end=e=>{
        const g=gesture.current;
        if(!g||g.id!==e.pointerId)return;
        const {m,p}=latest.current,b=m.book;
        if(e.type==='pointerup'&&g.mode!=='hand')move(e);
        gesture.current=null;if(g.pen)b.stylus.current=false;
        setLoop('');setPreview(null);live.current.width=live.current.width;
        if(e.type!=='pointerup')return;
        if(p!==g.p){b.props.say('The page changed during this gesture. Try again.');return;}
        if(g.mode==='draw'){
          if(g.points.length<4){
            if(m.kind==='hl')return;
            g.points.push(g.x+.02,g.y);g.pressure.push(g.pressure[0]);
          }
          const o={...g.o,pts:g.points};
          if(g.pen&&m.kind==='pencil'&&g.pressure.some(x=>x!==.5))o.pressure=g.pressure;
          g.items=p.items.concat(o);
        }else if(g.mode==='lasso'){
          choose(b,p,p.items.filter(o=>{
            const [l,t,r,d]=C.bounds(o);
            return C.inside(g.points,(l+r)/2,(t+d)/2);
          }));return;
        }
        if(g.items!==p.items)b.update({...p,items:g.items});
      };
      const events={pointerdown:start,pointermove:move,pointerup:end,pointercancel:end,lostpointercapture:end,touchstart:avoid,touchmove:avoid};
      for(const [type,fn] of Object.entries(events))target.addEventListener(type,fn,{passive:false});
      return ()=>{for(const [type,fn] of Object.entries(events))target.removeEventListener(type,fn);
        if(gesture.current?.pen)latest.current.m.book.stylus.current=false;gesture.current=null;};
    },[p?.id,surface]);
    if(!p)return null;
    const prop={ref,className:'tc-layer','data-files-marks':n,'data-canvas-units':p.h,'data-mode':m.mode||'off',
      style:{pointerEvents:m.mode?'auto':'none',touchAction:!m.mode||m.mode==='hand'?'auto':'pinch-zoom'}};
    return h('div',prop,
      h(Paint,{page:view,book:b.data,width:b.renderWidth||1450,overlay:!b.isCanvas}),
      h('canvas',{ref:live,width:1200,height:Math.min(5000,Math.round(view.h*1.2)),className:'tc-paint'}),
      loop&&h('svg',{viewBox:'0 0 1000 '+p.h,className:'tc-paint'},h('polygon',{points:loop,style:{stroke:'#2764c5',fill:'#2764c522',strokeDasharray:'7 5',strokeWidth:2}})),
      bounds&&h('div',{className:'tc-outline',style:{left:bounds[0]/10+'%',top:bounds[1]*100/p.h+'%',width:(bounds[2]-bounds[0])/10+'%',height:(bounds[3]-bounds[1])*100/p.h+'%'}},
        h('div',{'data-tc-resize':true,title:'Drag to resize'})));
  }

  // Local clipboard retains the actual selected assets, never references to another document.
  let clipboard=null;
  function selectionActions(m,getPage){
    const b=m.book;
    function data(){
      if(!b.selection)return [null,[]];
      const p=b.data.pages.find(p=>p.id===b.selection.page);
      const current=getPage();
      const layer=current?.id===b.selection?.page?current:p||current;
      return [layer,layer?selected(layer,b):[]];
    }
    function copy(cut=false){
      const [p,items]=data();if(!items.length)return;
      clipboard={slot:b.props.slotId,book:C.compact({...b.data,pages:[{items}]})};
      if(cut)remove();else b.props.say('Copied. Choose Paste here or on another page.');
    }
    function remove(){
      const [p,items]=data();
      if(!items.length||items.some(o=>o.locked)||!global.confirm('Delete '+items.length+' selected item(s) from this page?'))return;
      b.update({...p,items:p.items.filter(o=>!items.includes(o))});b.select(null);
    }
    function paste(){
      const p=getPage(),clip=clipboard?.slot===b.props.slotId&&clipboard.book;if(!p||!clip)return;
      const map=new Map(),assets={};
      function next(id){if(!map.has(id))map.set(id,b.id());return map.get(id);}
      const pasted=clip.pages[0].items.map(o=>{
        const q={...C.transform(o,0,0,18,18),id:b.id()};
        if(o.src){q.src=next(o.src);assets[q.src]=clip.assets[o.src];}
        if(o.group)q.group=next(o.group);
        return q;
      });
      const [l,t,r,d]=C.box(pasted),scale=Math.min(1,980/(r-l),(p.h*.98)/(d-t));
      const items=pasted.map(o=>C.transform(o,l,t,clamp(l,0,1000-(r-l)*scale)-l,clamp(t,0,p.h-(d-t)*scale)-t,scale));
      const page={...p,items:p.items.concat(items)};
      b.update(page,assets);choose(b,page,items);m.setMode('lasso');
    }
    function act(action) {
      const [p,items]=data();if(!items.length)return;
      const rest=p.items.filter(o=>!items.includes(o));
      const [l,t,r,d]=C.box(items);
      const group=b.id();
      const map=o=>{
        if(!items.includes(o))return o;
        if(action==='Lock'||action==='Unlock')return {...o,locked:action==='Lock'};
        if(action==='Group')return {...o,group};
        if(action==='Ungroup'){const q={...o};delete q.group;return q;}
        const size=action==='Larger'?1.12:action==='Smaller'?.89:1;
        return C.transform(o,(l+r)/2,(t+d)/2,0,0,size,action==='Rotate'?15:0);
      };
      if(action==='Edit text'||action==='Crop'){b.show({kind:action==='Crop'?'crop':'text',p,item:items[0]});return;}
      b.update({...p,items:action==='Front'?rest.concat(items):action==='Back'?items.concat(rest):p.items.map(map)});
    }
    const [p,items]=data();
    const locked=items.some(o=>o.locked);
    const controls=!items.length?null:h('div',{className:'tc-actions'},
      btn('Copy',()=>copy()),
      btn('Duplicate',()=>{copy();paste();}),
      btn(locked?'Unlock':'Lock',()=>act(locked?'Unlock':'Lock')),
      !locked&&[...(items.length===1&&items[0].type==='text'?['Edit text']:[]),
        ...(items.length===1&&items[0].type==='image'?['Crop']:[]),
        ...(items.length>1?[items.every(x=>x.group&&x.group===items[0].group)?'Ungroup':'Group']:[]),
        'Larger','Smaller','Rotate','Front','Back'].map(x=>btn(x,()=>act(x),{key:x})),
      !locked&&btn('Cut',()=>copy(true)),!locked&&btn('Delete',remove));
    function tint(c){
      if(!p||locked||!items.some(o=>o.type!=='image'))return;
      b.update({...p,items:p.items.map(o=>items.includes(o)&&o.type!=='image'?{...o,c}:o)});
    }
    return {copy,paste,remove,tint,controls};
  }

  function Modal({title,close,children}){
    const ref=useRef();
    useLayoutEffect(()=>{
      const el=ref.current,previous=document.activeElement;
      el.showModal();(el.querySelector('textarea,input[type=text]')||el.querySelector('button'))?.focus();
      return ()=>{el.close();previous?.focus?.({preventScroll:true});};
    },[]);
    return h('dialog',{ref,className:'tc-modal','data-files-dialog':'canvas','aria-label':title,onCancel:e=>{e.preventDefault();close();}},
      h('header',null,h('strong',null,title),toolBtn('close','Close',close)),children);
  }
  function ItemDialog({m,d,close}){
    const b=m.book,p=d.p,previous=d.item;
    const [item,set]=useState(previous||{id:b.id(),type:'text',x:clamp(d.x,0,690),y:clamp(d.y,0,Math.max(0,p.h-60)),
      size:28,w:310,h:36,c:R.ink.black,align:'left',angle:0,value:''});
    const change=patch=>set({...item,...patch});
    const crop=item.crop||[0,0,1,1],photo=item.type==='image';
    function save(){
      const next=photo?item:{...item,h:R.height(item)};
      const q={...p,items:previous?p.items.map(o=>o===previous?next:o):p.items.concat(next)};
      b.update(q);choose(b,q,[next]);m.setMode('lasso');close();
    }
    return h(Modal,{title:photo?'Crop picture':previous?'Edit text':'Text box',close},
      photo?h('div',null,h('div',{className:'tc-crop'},h('img',{src:b.data.assets[item.src],style:{clipPath:
        'inset('+[crop[1],1-crop[0]-crop[2],1-crop[1]-crop[3],crop[0]].map(a=>a*100+'%').join(' ')+')'}})),
        ['Left','Top','Right','Bottom'].map((name,i)=>{
          const axis=i%2,val=i<2?crop[i]:1-crop[axis]-crop[axis+2];
          return h('label',{key:name},name,h('input',{type:'range',min:0,max:Math.round((val+crop[axis+2]-.05)*100),
            value:Math.round(val*100),onChange:e=>{
              const r=crop.slice(),delta=Number(e.target.value)/100-val;
              if(i<2)r[i]+=delta;
              r[axis+2]-=delta;change({crop:r,w:item.w*r[2]/crop[2],h:item.h*r[3]/crop[3]});
            }}));
        }),btn('Restore picture',()=>change({crop:[0,0,1,1],w:item.w/crop[2],h:item.h/crop[3]}))):
      h('div',null,
        h('textarea',{placeholder:'Type here…','aria-label':'Text',value:item.value,rows:4,onChange:e=>change({value:e.target.value})}),
        h('label',null,'Size',h('input',{type:'range',min:12,max:90,value:item.size,onChange:e=>change({size:+e.target.value})}),item.size),
        h('label',null,'Colour',h('input',{type:'color',value:item.c,onChange:e=>change({c:e.target.value})})),
        h('label',null,'Alignment',h('select',{value:item.align,onChange:e=>change({align:e.target.value})},
          ['left','center','right'].map(x=>h('option',{value:x,key:x},x))))),
      h('footer',null,btn('Cancel',close),btn('Apply',save,{'data-canvas-apply':true,className:'tc-primary',disabled:!photo&&!item.value.trim()})));
  }

  function ExportDialog({m,source,active,close}){
    const b=m.book;
    const [max,count]=useState(()=>R.sourceCount(m,source));
    const [format,setFormat]=useState('pdf'),[editable,edit]=useState(true);
    const [opt,update]=useState({}),[from,start]=useState(1),[to,end]=useState(max),[preview,previewAt]=useState(active);
    const [sample,setSample]=useState(null),[error,fail]=useState(''),[busy,status]=useState(''),[result,done]=useState(null);
    // The first open on a phone replaces flowing text with the fixed paper
    // in this commit. Count the laid-out pages before drawing the preview.
    useLayoutEffect(()=>{
      if(source?.note){const total=R.sourceCount(m,source);count(total);end(total);}
    },[]);
    const native=format==='trackcanvas', image=['png','jpg'].includes(format);
    const valid=native||(Number.isInteger(from)&&Number.isInteger(to)&&from>=1&&from<=to&&to<=max);
    const n=clamp(preview,from,to);
    const base=F.splitName(b.rec.name).base||'Notebook';
    const name=base+(image?'-p'+from:'')+'.'+format;
    useEffect(()=>{
      let current=true;
      fail('');setSample(null);done(null);
      if(valid)R.collect(m,source,native?{}:opt,n,n).then(v=>{if(current)setSample(v);})
        .catch(e=>{if(current)fail(errors(e));});
      return ()=>{current=false;};
    },[format,opt,from,to,n,editable]);
    useEffect(()=>()=>{if(result)URL.revokeObjectURL(result.url);},[result]);
    const blank=sample&&!sample.pages[0].background&&!sample.pages[0].items.length;
    const sourceOption=source||b.data.pages.some(p=>p.background);
    async function generate(){
      fail('');status('Preparing pages…');
      try{
        const data=await R.collect(m,source,native?{}:{...opt,navigation:false},native?1:from,native?max:to);
        const blob=await R.output(data,format,editable,i=>status('Rendering page '+i+' of '+data.pages.length+'…'));
        const url=URL.createObjectURL(blob), file=new File([blob],name,{type:blob.type});
        done({file,url});
        const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();
      }catch(e){fail(errors(e));}finally{status('');}
    }
    return h(Modal,{title:'Export a copy',close},
      h('fieldset',{disabled:!!busy},
        h('div',{className:'tc-formats'},[['pdf','PDF'],['trackcanvas','Canvas'],['png','PNG'],['jpg','JPEG']].map(([v,label])=>
          btn(label,()=>{setFormat(v);const img=['png','jpg'].includes(v);start(img?active:1);end(img?active:max);previewAt(active);},
            {key:v,'aria-pressed':v===format,'data-canvas-format':v}))),
        h('div',{className:'tc-export-grid'},
          h('div',null,
            native?h('p',null,'All '+max+' pages with editable ink, text, pictures and source backgrounds. Upload the .trackcanvas file to continue editing.'):
            h(global.React.Fragment,null,
              h('label',null,image?'Page':'Pages',h('input',{'aria-label':'From page',type:'number',min:1,max,value:from||'',onChange:e=>{
                start(+e.target.value);if(image)end(+e.target.value);}}),
                !image&&' to ',!image&&h('input',{'aria-label':'To page',type:'number',min:1,max,value:to||'',onChange:e=>end(+e.target.value)}),' / '+max),
              h('strong',null,'Include'),
              [['writing','Handwriting'],['highlights','Highlights'],['text','Text boxes'],['pictures','Inserted pictures'],
                ...(sourceOption?[['source','Source page']]:[]),...(b.data.pages.some(p=>p.lined)?[['lines','Paper lines']]:[])].map(([k,label])=>
                h('label',{key:k},h('input',{type:'checkbox','data-canvas-include':k,checked:opt[k]!==false,onChange:e=>update({...opt,[k]:e.target.checked})}),label)),
              format==='pdf'&&h('label',{className:'tc-keep'},h('input',{type:'checkbox',checked:editable,onChange:e=>edit(e.target.checked)}),'Keep editable in Track'))),
          h('div',{className:'tc-preview'},
            sample?h('div',{style:{position:'relative',aspectRatio:'1000 / '+sample.pages[0].h,width:'100%'}},
              h(Paint,{page:sample.pages[0],book:sample,width:460})):valid?'Loading preview…':'Check the page range.',
            valid&&h('div',{className:'tc-row'},btn('Previous page',()=>previewAt(n-1),{disabled:n<=from},'‹'),n+' / '+max,btn('Next page',()=>previewAt(n+1),{disabled:n>=to},'›')))),
        blank&&h('p',null,'This page has no visible annotations or pictures.'),
        format==='pdf'&&h('p',null,editable?'Track embeds an editable copy of the included layers. Included pictures retain uncropped pixels. Turn this off to share only what you see.':
          'Only the visible page image will be shared. Text and links are flattened.')),
      error&&h('p',{role:'alert',className:'tc-error'},error),
      h('footer',null,result&&h('a',{download:result.file.name,href:result.url,'data-canvas-download':true},'Save again'),
        result&&navigator.canShare?.({files:[result.file]})&&btn('Share',()=>navigator.share({files:[result.file]}).catch(e=>{if(e.name!=='AbortError')fail(errors(e));})),
        btn(busy||'Download '+(native?'Canvas':format.toUpperCase()),generate,{className:'tc-primary','data-canvas-generate':true,disabled:!sample||!valid||!!busy})));
  }

  function SaveState({b}){
    if(b.error)return h('span',{className:'tc-error',role:'alert'},b.error,' ',btn('Retry',b.retry));
    const n=F.notebookOf(b.rec);
    if(!b.isCanvas&&!n&&!b.busy)return null;
    const s=n&&FS.statusOf(n.id);
    return h('span',{className:'tc-status',role:'status','data-canvas-saved':b.loaded&&!b.busy},
      !b.loaded?'Opening…':b.busy?'Saving…':n?.driveId?'Saved · Drive':s?.state==='paused'?'Saved locally · upload paused':
      s?.state==='uploading'?'Saved · uploading':s?.state==='queued'?'Saved · queued':n?'Saved on device':'PDF · editable');
  }


  function notePage(){
    const el=document.querySelector('[data-files-paper]');
    if(!el)return 1;
    const r=el.closest('[data-files-scroll]').getBoundingClientRect(), y=r.top+r.height*.38;
    return Number(Array.from(el.querySelectorAll('[data-files-note-page]')).find(x=>x.getBoundingClientRect().bottom>y)?.dataset.filesNotePage)||1;
  }
  function Actions({m}){
    const b=m.book;
    return h('div',{className:'tc-row'},
      toolBtn('undo','Undo',()=>b.undo(),{'data-canvas-undo':true,disabled:!b.canUndo}),
      toolBtn('redo','Redo',()=>b.undo(true),{'data-canvas-redo':true,disabled:!b.canRedo}),
      toolBtn('export','Export and share',()=>b.show({kind:'export'}),{'data-canvas-export':true,disabled:!b.loaded}));
  }
  function Toolbar({m,source=null,active=1}){
    const b=m.book,s=b.settings,d=b.dialog,close=()=>b.show(null);
    const n=()=>source?.note?notePage():source?.page||active;
    const getPage=()=>sheetAt(m,n());
    const a=selectionActions(m,getPage),clip=clipboard?.slot===b.props.slotId;
    const ref=useRef(null);
    const [adding,setAdding]=useState(false);
    const [problem,report]=useState('');
    const latest=useRef();latest.current=m;
    const [offset,place]=useState(null),moving=useRef();
    useEffect(()=>{
      const reset=()=>place(null);
      global.addEventListener('resize',reset);
      return ()=>global.removeEventListener('resize',reset);
    },[]);
    async function insert(file,page=n()){
      if(!file||adding)return;
      setAdding(true);report('');
      try{
        const {src,w,h}=await R.picture(await file);
        const current=latest.current,edit=current.book,p=sheetAt(current,page);
        if(!p||!edit.loaded)throw new Error('Wait for the page to appear and try again.');
        const k=Math.min(660/w,p.h*.55/h),id=b.id();
        const o={type:'image',id:b.id(),src:id,x:(1000-w*k)/2,y:Math.min(p.h*.19,(p.h-h*k)/2),w:w*k,h:h*k,angle:0};
        const q={...p,items:p.items.concat(o)};
        edit.update(q,{[id]:src});choose(edit,q,[o]);current.setMode('lasso');close();
      }catch(e){if(d)report(errors(e));else b.props.say(errors(e));}
      finally{setAdding(false);}
    }
    function chooseTool(t){
      if(t==='add'){report('');b.show({kind:'add'});return;}
      b.select(null);
      if(['pen','hl','pencil'].includes(t))m.pick(t);
      else m.setMode(m.mode===t?null:t);
    }
    useEffect(()=>{
      const scope=ref.current?.closest('[data-files-viewer]');
      if(!scope||!b.loaded||d)return;
      function allowed(e){return usable(e.target)&&!document.querySelector('[data-files-dialog],[data-files-pad],dialog[open]')&&
        (document.body===e.target||scope.contains(e.target));}
      function paste(e){
        const f=Array.from(e.clipboardData?.files||[]).find(f=>f.type.startsWith('image/'));
        if(allowed(e)&&f){e.preventDefault();insert(f);}
      }
      function key(e){
        if(!allowed(e)||e.defaultPrevented)return;
        const k=e.key.toLowerCase(),cmd=e.ctrlKey||e.metaKey;
        if(cmd&&k==='z')b.undo(e.shiftKey);
        else if(cmd&&k==='y')b.undo(true);
        else if(cmd&&b.selection&&(k==='c'||k==='x')&&!String(global.getSelection()))a.copy(k==='x');
        else if((k==='delete'||k==='backspace')&&b.selection)a.remove();
        else if(k==='escape'&&b.selection)b.select(null);
        else return;
        e.preventDefault();
      }
      function over(e){if(e.dataTransfer?.types.includes('Files'))e.preventDefault();}
      function drop(e){
        const f=e.dataTransfer?.files[0];if(!f)return;
        e.preventDefault();insert(f,Number(e.target.closest('[data-files-marks]')?.dataset.filesMarks)||n());
      }
      document.addEventListener('paste',paste);document.addEventListener('keydown',key);
      scope.addEventListener('dragover',over);scope.addEventListener('drop',drop);
      return ()=>{document.removeEventListener('paste',paste);document.removeEventListener('keydown',key);
        scope.removeEventListener('dragover',over);scope.removeEventListener('drop',drop);};
    });
    const tools=[['pen','Pen'],['pencil','Pencil'],['hl','Highlighter'],['erase','Eraser'],['text','Text box'],['lasso','Lasso'],['add','Add picture'],['hand','Hand']];
    const tool=([k,label])=>{
      const draw=['pen','pencil','hl'].includes(k),tag={pen:'pen',hl:'draw',erase:'erase'}[k],name=k==='erase'?'eraser':k;
      const on=draw?m.mode==='draw'&&m.kind===k:m.mode===k;
      return toolBtn(name,label,()=>chooseTool(k),{key:k,disabled:!b.loaded,'data-canvas-tool':name,
        'aria-pressed':on,'data-armed':draw&&k===m.kind&&!m.mode,...(tag?{['data-files-mark-'+tag]:true}:{})});
    };
    const swatches=kind=>h('div',{className:'tc-row tc-swatches'},
      (kind==='hl'?Object.keys(R.pastel):['black','blue','red','teal','orange','coral','purple','grey']).map(c=>{
        const col=R.colour(kind,c);
        return btn(c,()=>kind==='selection'?a.tint(col):m.setColor(c),{key:c,'data-files-mark-color':c,
          'aria-pressed':kind!=='selection'&&c===m.color},h('i',{style:{background:col}}));
      }));
    function widths(k){
      return h('div',{className:'tc-row tc-widths'},({eraser:[6,14,28],pen:[2,4,8],pencil:[1.5,3,6],hl:[12,20,35]})[k].map((w,i)=>
        btn(['Fine','Medium','Broad'][i],()=>b.change({...s,[k]:w}),{key:w,'data-canvas-width':w,'aria-pressed':s[k]===w},
          h('i',{style:{width:[4,8,14][i],height:[4,8,14][i]}}))));
    }
    function upload(label,attrs){
      return h('label',{className:'tc-upload'},icon('photo'),label,h('input',{type:'file',accept:'image/*',disabled:adding,...attrs,
        onChange:e=>{insert(e.target.files[0]);e.target.value='';}}));
    }
    const photos=F.records(b.props.files).filter(r=>['png','jpeg','image'].includes(F.typeOfRecord(r)));
    return h(global.React.Fragment,null,
      h('div',{className:'tc-toolspace'},
        h('div',{className:'tc-tools',role:'toolbar','aria-label':'Notebook tools',ref,
          style:offset?{position:'fixed',left:offset.x,top:offset.y,zIndex:49}:undefined},
          h('div',{className:'tc-row tc-icons'},
            !source&&h('span',{className:'tc-handle',title:'Drag tools · double click to reset',onDoubleClick:()=>place(null),
              onPointerDown:e=>{const r=ref.current.getBoundingClientRect();moving.current={x:e.clientX-r.left,y:e.clientY-r.top};e.currentTarget.setPointerCapture(e.pointerId);},
              onPointerMove:e=>{const g=moving.current;if(!g)return;
                place({x:clamp(e.clientX-g.x,0,innerWidth-ref.current.offsetWidth),y:clamp(e.clientY-g.y,0,innerHeight-ref.current.offsetHeight)});},
              onLostPointerCapture:()=>{moving.current=null;}},icon('grip')),
            tools.map(tool),toolBtn('next','More tools',()=>b.show({kind:'tools'}))),
          h('div',{className:'tc-row tc-settings'},
            m.mode==='erase'?h(global.React.Fragment,null,widths('eraser'),
              [false,true].map(v=>btn(v?'Partial':'Whole',()=>b.change({...s,partial:v}),{key:String(v),'aria-pressed':s.partial===v,'data-canvas-eraser':v?'partial':'whole'}))):
            m.mode==='lasso'?h(global.React.Fragment,null,a.controls||h('span',null,'Tap an item or circle a group'),clip&&btn('Paste',a.paste)):
            m.mode==='text'?'Tap the page to type or edit text':
            m.mode==='hand'?'Drag to move · Pinch to zoom':h(global.React.Fragment,null,swatches(m.kind),widths(m.kind))))),
      source&&h('div',{className:'tc-aux'},h(Actions,{m}),h(SaveState,{b})),
      d?.kind==='tools'&&h(Modal,{title:'Notebook tools',close},
        h('div',{className:'tc-menu'},tools.map(([k,t])=>btn(t,()=>{close();chooseTool(k);},{key:k})),
          clip&&btn('Paste',()=>{close();a.paste();}),offset&&btn('Reset position',()=>{place(null);close();})),
        b.selection&&h('div',null,'Recolour selection',swatches('selection'))),
      d?.kind==='add'&&h(Modal,{title:'Add a picture',close},
        h('div',{className:'tc-menu'},upload('Photos or files',{'data-canvas-photo':true}),
          navigator.maxTouchPoints>0&&upload('Camera',{capture:'environment'})),
        h('p',null,'You can also paste or drop a picture on the page.'),
        photos.length>0&&h('strong',null,'From FILES'),
        h('div',{className:'tc-photos'},photos.map(r=>btn(r.name,()=>insert(FS.fetchBlob(r)),{key:r.id,disabled:adding}))),
        adding&&h('p',null,'Reading picture…'),problem&&h('p',{role:'alert',className:'tc-error'},problem)),
      d?.kind==='export'&&h(ExportDialog,{m,source,active:n(),close}),
      (d?.kind==='text'||d?.kind==='crop')&&h(ItemDialog,{m,d,close}));
  }

  // Keep page dimensions in the scroll layout even when their bitmaps are far away.
  function Sheet({m,p,n,active}){
    const ref=useRef(null),[near,set]=useState(n===1);
    useEffect(()=>{
      if(!global.IntersectionObserver){set(true);return;}
      const io=new IntersectionObserver(es=>set(es[0].isIntersecting),{root:ref.current.closest('[data-files-scroll]'),rootMargin:'110% 0px'});
      io.observe(ref.current);return ()=>io.disconnect();
    },[]);
    return h('section',{className:'tc-sheet',ref,'data-canvas-page':n,'aria-label':'Page '+n,
      style:{aspectRatio:'1000 / '+p.h}},(near||active)&&h(Layer,{tool:m,page:n,ratio:p.h/1000}));
  }

  function View({m,full,children}){
    const b=m.book,props=b.props,pages=b.data.pages,count=pages.length;
    const [rail,toggle]=useState(false),[grid,showGrid]=useState(false),[stars,filter]=useState(false);
    const [index,focus]=useState(1),n=Math.min(count,index),p=pages[n-1];
    const [zoom,scale]=useState(1);
    const pane=useRef(),jump=useRef(null);
    const title=F.splitName(b.rec.name).base;
    const close=()=>b.show(null);
    function go(k){
      focus(k);b.select(null);
      jump.current=k;
      if(props.phone||grid){toggle(false);showGrid(false);}
      requestAnimationFrame(()=>{
        const el=pane.current?.querySelector('[data-canvas-page="'+k+'"]');
        if(el)pane.current.scrollTop=k===1?0:el.offsetTop-8;
        jump.current=null;
      });
    }
    function scroll(){
      if(jump.current||!pane.current)return;
      const r=pane.current.getBoundingClientRect(),target=r.top+r.height*.38;
      const cur=Array.from(pane.current.querySelectorAll('[data-canvas-page]')).find(x=>x.getBoundingClientRect().bottom>target);
      if(cur)focus(Number(cur.dataset.canvasPage));
    }
    function pageEdit(how){
      const list=pages.slice();let k=n;
      if(how==='delete'){
        if(count<=1||!global.confirm('Delete page '+n+' and everything on it?'))return;
        list.splice(n-1,1);k=Math.min(n,list.length);
      }else if(how==='up'||how==='down'){
        k=n+(how==='up'?-1:1);
        list.splice(k-1,0,list.splice(n-1,1)[0]);
      }else if(how==='bookmark'){
        const q={...p};
        if(q.bookmark)delete q.bookmark;else q.bookmark=true;
        b.update(q);return;
      }else{
        k=how==='append'?count+1:n+1;
        list.splice(k-1,0,how==='duplicate'?{...p,id:b.id()}:C.page(b.id()));
      }
      b.changeDoc({...b.data,pages:list});go(k);
    }
    async function original(){
      try{
        const url=URL.createObjectURL(await FS.fetchBlob(b.rec)),a=document.createElement('a');
        a.href=url;a.download=b.rec.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
      }catch(e){props.say(errors(e));}
    }
    const rename=()=>{close();props.onRename();};
    return h('div',{className:'tc-notebook'+(full.on?' fdir-full':''),'data-files-viewer':b.rec.id,
      'data-files-viewer-type':'canvas','data-files-full':full.on||undefined},
      h('header',{className:'tc-bar','data-files-tools':true},
        h('div',{className:'tc-left'},toolBtn('back','Back to folder',props.onBack,{'data-files-back':true}),
          btn(title,rename,{className:'tc-name','data-files-rename':true})),
        h(Toolbar,{m,active:n}),
        h('div',{className:'tc-right'},
          h(Actions,{m}),toolBtn('more','More',()=>b.show({kind:'more'}),{'data-canvas-more':true}),
          toolBtn('pages','Pages',()=>{toggle(!rail);showGrid(false);},{disabled:!b.loaded,'aria-pressed':rail,'data-canvas-pages':true}))),
      h('div',{className:'tc-body'},
        h('div',{className:'tc-scroll',ref:pane,'data-files-scroll':true,onScroll:scroll},
          p&&h('div',{className:'tc-stack',style:{width:zoom*100+'%',maxWidth:zoom*850+'px'}},
            h('div',{className:'tc-meta'},btn(title,rename,{className:'tc-title'}),h(SaveState,{b})),
            pages.map((page,i)=>h(Sheet,{m,p:page,n:i+1,key:page.id,active:i+1===n})),
            btn('+ Page',()=>pageEdit('append'),{className:'tc-add-page','data-canvas-append':true})),
          !p&&h(SaveState,{b})),
        p&&rail&&h('aside',{className:'tc-pages'+(grid?' tc-grid':''),'aria-label':'Pages'},
          h('header',null,h('strong',null,'Pages · '+n+' / '+count),toolBtn('close','Close pages',()=>{toggle(false);showGrid(false);})),
          h('div',{className:'tc-row'},btn('Bookmarks',()=>filter(!stars),{'aria-pressed':stars}),btn('Grid',()=>showGrid(!grid),{'aria-pressed':grid})),
          h('div',{className:'tc-thumbs'},
            pages.map((q,i)=>stars&&!q.bookmark?null:
              btn('Page '+(i+1),()=>go(i+1),{key:q.id,'aria-current':i+1===n?'page':undefined,'data-canvas-jump':i+1},
                h(global.React.Fragment,null,h('div',{className:'tc-thumb',style:{aspectRatio:'1000 / '+q.h}},h(Paint,{page:q,book:b.data,width:210})),
                  h('span',null,q.bookmark&&icon('bookmark'),i+1,q.pins?.length?' · '+q.pins.join(', '):'')))),
            stars&&!pages.some(q=>q.bookmark)&&h('p',null,'No bookmarks yet.')),
          h('div',{className:'tc-menu'},
            [['bookmark',p.bookmark?'Unbookmark':'Bookmark'],['insert','Insert after'],['duplicate','Duplicate'],['delete','Delete page',count===1],
              ['up','Move up',n===1],['down','Move down',n===count]].map(([a,t,disabled])=>btn(t,()=>pageEdit(a),{key:a,disabled,'data-canvas-page-action':a})))),
        p&&!rail&&btn('Show pages',()=>toggle(true),{className:'tc-page-number'},n+' / '+count)),
      b.dialog?.kind==='more'&&h(Modal,{title,close},
        h('div',{className:'tc-row tc-zoom'},btn('Zoom out',()=>scale(Math.max(.5,zoom-.25)),{},'−'),Math.round(zoom*100)+'%',
          btn('Zoom in',()=>scale(Math.min(4,zoom+.25)),{},'+'),btn('Fit',()=>scale(1))),
        h('div',{className:'tc-menu'},btn('Rename',rename),
          btn(full.on?'Exit full screen':'Full screen',()=>{close();if(full.on)full.exit();else full.enter();},full.on?{'data-files-full-exit':true}:{'data-files-full-enter':true}),
          b.rec.trackPDF&&btn('Download original',original),
          btn('Delete',()=>{close();props.onDelete();},{'data-files-delete':true,disabled:b.busy})),
        children,h(SaveState,{b})));
  }
  global.TrackCanvasView={icon,enhanced,Layer,Toolbar,View,Paint};
})(window);
