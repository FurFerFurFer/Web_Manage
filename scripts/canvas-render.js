/* Canvas rendering and export. The same paths, text layout and page geometry
   are used for a sheet, a thumbnail, a preview and the final PDF or photo. */
(function(global){
  'use strict';
  const C=global.TrackCanvas,F=global.TrackFiles;
  const ink={black:'#111827',red:'#dc2626',blue:'#2563eb',green:'#15803d',
    teal:'#129487',orange:'#f59e0b',coral:'#e36966',purple:'#9751ca',grey:'#888888'};
  const pastel={yellow:'#fde047',green:'#86efac',blue:'#93c5fd',pink:'#f9a8d4',
    orange:'#ffa478',teal:'#46d9c8',purple:'#c499ea',red:'#ff7e87'};
  const colour=(kind,key)=>(kind==='hl'?pastel:ink)[key]||'#111827';
  const imageCache=new Map();
  function loadImage(src) {
    if(imageCache.has(src))return imageCache.get(src);
    const p=new Promise((res,rej)=>{
      const im=new Image();
      im.onload=()=>res(im);
      im.onerror=()=>{imageCache.delete(src);rej(new Error('Cannot read this picture. Try a PNG or JPEG.'));};
      im.src=src;
    });
    if(imageCache.size>=12)imageCache.delete(imageCache.keys().next().value);
    imageCache.set(src,p);
    return p;
  }
  const canvas=(w,h)=>{
    const el=document.createElement('canvas');el.width=Math.max(1,Math.round(w));el.height=Math.max(1,Math.round(h));return el;
  };
  async function picture(file){
    if(!file || file.size>64*1024*1024)throw new Error('Choose a picture under 64 MB.');
    const url=URL.createObjectURL(file);
    try{
      const im=await loadImage(url), w=im.naturalWidth,h=im.naturalHeight;
      if(!w||!h||w*h>64000000)throw new Error('The picture is empty or too large.');
      // Keep printable pixels and orientation. Never embed an external URL or active SVG.
      const surface=canvas(w,h);
      surface.getContext('2d').drawImage(im,0,0);
      const src=surface.toDataURL(file.type==='image/jpeg'?'image/jpeg':'image/png',.96);
      if(src==='data:,')throw new Error('This picture is too large for the browser.');
      return {src,w,h};
    }finally{URL.revokeObjectURL(url);imageCache.delete(url);}
  }
  function lines(ctx){
    ctx.lineWidth=1;
    ctx.strokeStyle='#abd3e2';ctx.beginPath();
    for(let y=28;y<293;y+=7){ctx.moveTo(0,y*1000/210);ctx.lineTo(1000,y*1000/210);}
    ctx.stroke();ctx.strokeStyle='#efb9b8';ctx.beginPath();ctx.moveTo(145,0);ctx.lineTo(145,C.H);ctx.stroke();
  }
  function path(ctx,o) {
    const p=o.pts;
    ctx.save();
    ctx.lineWidth=o.w;ctx.lineJoin='round';ctx.lineCap=o.square?'butt':'round';ctx.strokeStyle=o.c;
    if(o.type==='highlight'){ctx.globalCompositeOperation='multiply';ctx.globalAlpha=.63;}
    if(o.type==='pencil'){ctx.globalAlpha=.57;ctx.setLineDash([.55,.4]);}
    ctx.beginPath();ctx.moveTo(p[0],p[1]);
    for(let i=2;i<p.length;i+=2){
      if(o.pressure){
        ctx.lineWidth=o.w*(.35+1.3*(o.pressure[i/2]+o.pressure[i/2-1])/2);
        ctx.beginPath();ctx.moveTo(p[i-2],p[i-1]);ctx.lineTo(p[i],p[i+1]);ctx.stroke();
      }else if(i+2<p.length)ctx.quadraticCurveTo(p[i],p[i+1],(p[i]+p[i+2])/2,(p[i+1]+p[i+3])/2);
      else ctx.lineTo(p[i],p[i+1]);
    }
    if(!o.pressure)ctx.stroke();
    ctx.restore();
  }
  function textLines(ctx,o) {
    ctx.font=o.size+'px system-ui, sans-serif';
    const rows=[];
    for(const str of o.value.split('\n')){
      let line='';
      for(const ch of str) {
        if(line && ctx.measureText(line+ch).width>o.w){rows.push(line);line='';}
        line+=ch;
      }
      rows.push(line);
    }
    return rows;
  }
  function height(o){return textLines(canvas(1,1).getContext('2d'),o).length*o.size*1.3;}
  function draw(ctx,o,images){
    if(C.stroke(o)){path(ctx,o);return;}
    ctx.save();ctx.translate(o.x+o.w/2,o.y+o.h/2);ctx.rotate(o.angle*Math.PI/180);ctx.translate(-o.w/2,-o.h/2);
    if(o.type==='image'){
      const [x,y,w,h]=o.crop||[0,0,1,1], im=images[o.src];
      ctx.drawImage(im,x*im.width,y*im.height,w*im.width,h*im.height,0,0,o.w,o.h);
    }else{
      ctx.fillStyle=o.c;ctx.textAlign=o.align;ctx.textBaseline='top';
      const x=o.align==='right'?o.w:o.align==='center'?o.w/2:0;
      textLines(ctx,o).forEach((line,i)=>ctx.fillText(line,x,(i*1.3+.08)*o.size));
    }
    ctx.restore();
  }
  async function render(p,assets,width,overlay=false) {
    const scale=Math.min(width/1000,5400/p.h,Math.sqrt(16000000/(1000*p.h)));
    const out=canvas(1000*scale,p.h*scale),ctx=out.getContext('2d'),images=Object.create(null);
    ctx.scale(out.width/1000,out.height/p.h);
    const ids=new Set(p.items.filter(o=>o.type==='image').map(o=>o.src));
    if(p.background)ids.add(p.background);
    await Promise.all([...ids].map(async id=>{images[id]=await loadImage(assets[id]);}));
    if(!overlay){ctx.fillStyle='white';ctx.fillRect(0,0,1000,p.h);}
    if(p.lined)lines(ctx);
    if(p.background)ctx.drawImage(images[p.background],0,0,1000,p.h);
    p.items.forEach(o=>draw(ctx,o,images));
    return out;
  }

  // Preserve line breaks from the actual, sanitised Markdown preview. A local
  // SVG snapshot never fetches resources embedded in pasted HTML.
  async function noteBackground(n) {
    const el=document.querySelector('[data-files-paper] .fdir-paper-body');
    if(el?.querySelector('[data-files-preview="empty"]'))return;
    if(!el || !el.querySelector('[data-files-preview="html"]'))throw new Error('Wait for the note preview to load.');
    const w=el.offsetWidth,h=Math.round(w*F.NOTE_PAGE_RATIO);
    const copy=el.cloneNode(true), originals=[el,...el.querySelectorAll('*')];
    const clones=[copy,...copy.querySelectorAll('*')];
    const props='box-sizing display width height line-height font-family font-style font-size font-weight color white-space text-align list-style-type border-collapse border padding margin word-break overflow-wrap text-decoration'.split(' ');
    for(let i=0;i<originals.length;i++) {
      const o=originals[i],c=clones[i],style=getComputedStyle(o);
      for(const name of c.getAttributeNames()) c.removeAttribute(name);
      for(const name of props)c.style.setProperty(name,style.getPropertyValue(name));
      if(o.tagName==='IMG'){
        if(!o.naturalWidth)throw new Error('A note picture has not loaded yet.');
        const png=canvas(o.naturalWidth,o.naturalHeight);
        png.getContext('2d').drawImage(o,0,0);c.src=png.toDataURL();
      }
      if(/^(VIDEO|AUDIO|IFRAME|OBJECT|STYLE|LINK|SCRIPT|SOURCE|SVG)$/i.test(o.tagName))c.remove();
    }
    const xml=new XMLSerializer().serializeToString(copy);
    const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+(w*2)+'" height="'+(h*2)+'" viewBox="0 0 '+w+' '+h+'">'+
      '<foreignObject y="'+(-(n-1)*h)+'" width="'+w+'" height="'+Math.max(h,el.offsetHeight)+'">'+xml+'</foreignObject></svg>';
    const im=await loadImage('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg));
    const png=canvas(w*2,h*2);png.getContext('2d').drawImage(im,0,0);return png.toDataURL();
  }
  function legacy(m,n,h,old) {
    const covered=new Set(old?.covered||[]);
    const extra=[];
    for(const item of F.highlightsOf(m.book.rec,n)){
      if(covered.has(String(item.id)))continue;
      covered.add(String(item.id));
      const c=colour(item.tool==='pen'?'pen':'hl',item.color);
      if(item.tool==='text'){
        for(let i=0;i<item.rects.length;i+=4){
          const [x,y,w,r]=item.rects.slice(i,i+4),cy=(y+r/2)*h;
          extra.push({type:'highlight',id:m.book.id(),pts:[x*1000,cy,(x+w)*1000,cy],square:true,w:r*h,c});
        }
      }else extra.push({type:item.tool==='pen'?'pen':'highlight',id:m.book.id(),w:item.w*1000,c,
        pts:item.pts.map((v,i)=>v*(i%2?h:1000))});
    }
    return {...(old||C.page('source-'+n,h,false)),h,items:[...(old?.items||[]),...extra],covered:[...covered]};
  }
  function sourceCount(m,s){
    if(!s)return m.book.data.pages.length;
    if(s.doc)return s.doc.numPages;
    if(s.note){
      const paper=document.querySelector('[data-files-paper]');
      const body=paper?.querySelector('.fdir-paper-body');
      const textPages=body?.offsetWidth?Math.ceil(body.offsetHeight/Math.round(body.offsetWidth*F.NOTE_PAGE_RATIO)):1;
      return Math.max(textPages,Number(paper?.dataset.filesPaperPages)||1);
    }
    return 1;
  }
  async function collect(m,s,opt,from,to) {
    const b=m.book.data;
    if(!s)return C.filter(b,opt,from-1,to);
    const result=C.book();result.assets={...b.assets};
    for(let n=from;n<=to;n++){
      let h=C.H,pt=C.PT,bg;
      if(s.doc){
        const pg=await s.doc.getPage(n),vp=pg.getViewport({scale:1});
        h=vp.height*1000/vp.width;pt=vp.width;
        if(opt.source!==false){
          const viewport=pg.getViewport({scale:Math.min(1900/vp.width,4500/vp.height)});
          const el=canvas(viewport.width,viewport.height);
          await pg.render({canvasContext:el.getContext('2d'),viewport}).promise;
          bg=el.toDataURL('image/jpeg',.96);
        }
      }else if(s.url){
        const im=await loadImage(s.url);
        h=im.naturalHeight*1000/im.naturalWidth;
        if(opt.source!==false){
          const out=canvas(im.naturalWidth,im.naturalHeight);
          out.getContext('2d').drawImage(im,0,0);bg=out.toDataURL();
        }
      }else if(s.note && opt.source!==false)bg=await noteBackground(n);
      const p=legacy(m,n,h,m.book.savedPage(n));
      p.pt=pt;
      if(bg){p.background=m.book.id();result.assets[p.background]=bg;}
      if(F.bookmarksOf(m.book.rec).includes(n))p.bookmark=true;
      const pins=F.pinsOf(m.book.rec).filter(pin=>pin.page<=n&&F.pinEnd(pin)>=n);
      if(pins.length)p.pins=pins.map(pin=>pin.name);
      result.pages.push(p);
    }
    return C.filter(result,opt);
  }
  function blob(el,type){
    return new Promise((ok,no)=>el.toBlob(b=>b?ok(b):no(new Error('Image could not be encoded.')),type,.95));
  }
  async function output(b,format,editable,progress){
    if(format==='trackcanvas')return C.pack(b);
    const pdf=C.pdfWriter();
    for(let i=0;i<b.pages.length;i++) {
      progress?.(i+1);
      const p=b.pages[i],el=await render(p,b.assets,2000);
      if(format!=='pdf')return blob(el,format==='png'?'image/png':'image/jpeg');
      pdf.add(p,el.width,el.height,await blob(el,'image/jpeg'));
      el.width=el.height=1;
    }
    return pdf.finish(editable?C.pack(b):null);
  }
  global.TrackCanvasRender={ink,pastel,colour,loadImage,picture,path,render,height,legacy,collect,sourceCount,output};
})(window);
