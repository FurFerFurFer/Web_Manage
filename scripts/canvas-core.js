/* Portable Track pages. All geometry is in page units (width = 1000).
   Original files, storage, the clock and UI are deliberately outside this module. */
(function (global) {
  'use strict';
  const H = 1000 * 297 / 210, PT = 210 * 72 / 25.4;
  const validId = s => typeof s === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(s);
  const num = (v,min=-100000,max=100000) => Number.isFinite(v) && v>=min && v<=max;
  const plain = v => v && typeof v === 'object' && !Array.isArray(v);
  const asset = s => typeof s === 'string' && /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(s);
  const stroke = o => ['pen','pencil','highlight'].includes(o.type);
  function page(id, h=H, lined=true, pt=PT) { return {id,h,pt,lined,items:[]}; }
  function book(pages=[]) { return {format:'TrackCanvas',version:1,pages,assets:{}}; }
  const valid = x => { if (!x) throw new Error('Invalid or unsupported Canvas. Nothing was imported.'); };
  const keys = (v,fields) => valid(plain(v) && Object.keys(v).every(k=>fields.includes(k)));
  function validate(b, layer=false) {
    keys(b,['format','version','pages','assets']);
    valid(b.format==='TrackCanvas' && b.version===1 && Array.isArray(b.pages) &&
      (layer||b.pages.length) && b.pages.length<=10000 && plain(b.assets));
    const seen = new Set();
    for(const [id,src] of Object.entries(b.assets)) valid(validId(id) && asset(src));
    const has = id => validId(id) && Object.hasOwn(b.assets,id);
    for (const p of b.pages) {
      keys(p,['id','h','pt','lined','items','background','bookmark','pins',...(layer?['covered']:[])]);
      valid(validId(p.id) && !seen.has(p.id) && num(p.h,1) && num(p.pt,1,14400) &&
        typeof p.lined==='boolean' && Array.isArray(p.items));
      seen.add(p.id);
      if ('covered' in p) valid(Array.isArray(p.covered) && p.covered.every(x=>typeof x==='string'));
      if ('background' in p) valid(has(p.background));
      if ('bookmark' in p) valid(typeof p.bookmark==='boolean');
      if ('pins' in p) valid(Array.isArray(p.pins)&&p.pins.every(x=>typeof x==='string'));
      const ids=new Set();
      for (const o of p.items) {
        const basic=['type','id','group','locked'];
        valid(plain(o) && validId(o.id) && !ids.has(o.id) && (!('group' in o)||validId(o.group)) &&
          (!('locked' in o)||typeof o.locked==='boolean'));
        ids.add(o.id);
        if (o.type!=='image') valid(typeof o.c==='string' && /^#[a-f0-9]{6}$/i.test(o.c));
        if (stroke(o)) {
          keys(o,basic.concat('c','pts','w','pressure','square'));
          valid(num(o.w,0.01,1000) && Array.isArray(o.pts) && o.pts.length>=4 &&
            !(o.pts.length%2) && o.pts.every(n=>num(n)));
          if ('square' in o) valid(typeof o.square==='boolean');
          if ('pressure' in o) valid(Array.isArray(o.pressure) && o.pressure.length*2===o.pts.length &&
            o.pressure.every(n=>num(n,0,1)));
        } else {
          valid(num(o.x)&&num(o.y)&&num(o.w,.01)&&num(o.h,.01)&&num(o.angle));
          const box=basic.concat('x','y','w','h','angle');
          if(o.type==='text') {
            keys(o,box.concat('c','value','size','align'));
            valid(typeof o.value==='string' && num(o.size,1,2000) && ['left','center','right'].includes(o.align));
          } else {
            keys(o,box.concat('src','crop'));
            valid(o.type==='image' && has(o.src));
            if ('crop' in o) {
              const r=o.crop;
              valid(Array.isArray(r)&&r.length===4&&r.every(n=>num(n,0,1))&&r[2]>0&&r[3]>0&&
                r[0]+r[2]<=1.00001 && r[1]+r[3]<=1.00001);
            }
          }
        }
      }
    }
    return b;
  }
  // Only referenced assets travel. This also drops the last copy of a deleted picture.
  function compact(b) {
    const assets=Object.create(null);
    const add=id=>{if(id) {valid(Object.hasOwn(b.assets,id));assets[id]=b.assets[id];}};
    for(const p of b.pages){add(p.background);for(const o of p.items)if(o.type==='image')add(o.src);}
    return {...b,assets};
  }
  function category(o) {
    return ({highlight:'highlights',pen:'writing',pencil:'writing',text:'text',image:'pictures'})[o.type];
  }
  function filter(b, options={}, start=0, end=b.pages.length) {
    const pages=b.pages.slice(start,end).map(p=>{
      const q={...p,lined:p.lined&&options.lines!==false,items:p.items.filter(o=>options[category(o)]!==false)};
      delete q.covered;
      if(options.source===false) delete q.background;
      if(options.navigation===false) {delete q.pins;delete q.bookmark;}
      return q;
    });
    return compact({...b,pages});
  }
  const mime='application/vnd.track.canvas+json';
  function pack(b, layer=false) {
    return new Blob([JSON.stringify(validate(compact(b),layer))],{type:mime});
  }
  async function unpack(blob, layer=false) {
    if(!blob || !blob.size || blob.size>512*1024*1024) throw new Error('Empty Canvas or over 512 MB.');
    return compact(validate(JSON.parse(await blob.text()),layer));
  }

  // PDF 1.7. A regular JPEG XObject per page, plus an optional, self-contained
  // embedded file. The byte offset comment lets Upload skip parsing ordinary PDFs.
  function pdfWriter() {
    const parts=[], offsets=[], kids=[];
    let size=0;
    const put=d=>{parts.push(d);size+=typeof d==='string'?d.length:d.size;}; // all PDF syntax is ASCII
    const start=n=>{offsets[n]=size;put(n+' 0 obj\n');};
    const object=(n,value)=>{start(n);put(value+'\nendobj\n');};
    const stream=(n,attrs,data)=>{
      start(n);put('<< '+attrs+' /Length '+data.size+' >>\nstream\n');
      const at=size;put(data);put('\nendstream\nendobj\n');return at;
    };
    put('%PDF-1.7\n%TrackCanvas-1\n');
    return {
      add(p,width,height,jpeg){
        const n=3+kids.length*3, w=p.pt.toFixed(4), h=(p.pt*p.h/1000).toFixed(4);
        kids.push(n+' 0 R');
        object(n,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+w+' '+h+'] /Resources << /XObject << /Im '+
          (n+1)+' 0 R >> >> /Contents '+(n+2)+' 0 R >>');
        stream(n+1,'/Type /XObject /Subtype /Image /Width '+width+' /Height '+height+
          ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode',jpeg);
        stream(n+2,'',new Blob(['q\n'+w+' 0 0 '+h+' 0 0 cm\n/Im Do\nQ']));
      },
      finish(editable) {
        valid(kids.length);
        let names='',marker='';
        if(editable){
          const n=3+kids.length*3;
          const at=stream(n,'/Type /EmbeddedFile /Subtype /application#2Fvnd.track.canvas+json',editable);
          object(n+1,'<< /Type /Filespec /F (Notebook.trackcanvas) /EF << /F '+n+' 0 R >> >>');
          names=' /Names << /EmbeddedFiles << /Names [(Notebook.trackcanvas) '+(n+1)+' 0 R] >> >>';
          marker='%TrackCanvas-Data '+at+' '+editable.size+'\n';
        }
        object(1,'<< /Type /Catalog /Pages 2 0 R'+names+' >>');
        object(2,'<< /Type /Pages /Count '+kids.length+' /Kids ['+kids.join(' ')+'] >>');
        const xref=size;
        put('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');
        for(let i=1;i<offsets.length;i++)put(String(offsets[i]).padStart(10,'0')+' 00000 n \n');
        put('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\n'+marker+'startxref\n'+xref+'\n%%EOF\n');
        return new Blob(parts,{type:'application/pdf'});
      }
    };
  }
  async function embedded(blob) {
    if(!(await blob.slice(0,32).text()).startsWith('%PDF-1.7\n%TrackCanvas-1\n'))return null;
    const tail=await blob.slice(-180).text();
    const match=tail.match(/%TrackCanvas-Data (\d+) (\d+)\nstartxref\n\d+\n%%EOF\s*$/);
    if(!match) return null;
    const a=+match[1], z=a+Number(match[2]);
    valid(a>0&&z<blob.size&&(await blob.slice(a-7,a).text())==='stream\n' &&
      (await blob.slice(z,z+10).text())==='\nendstream');
    return unpack(blob.slice(a,z));
  }

  function bounds(o) {
    if(!stroke(o)) {
      const a=o.angle*Math.PI/180, co=Math.abs(Math.cos(a)), si=Math.abs(Math.sin(a));
      const w=o.w*co+o.h*si,h=o.h*co+o.w*si;
      return [o.x+(o.w-w)/2,o.y+(o.h-h)/2,o.x+(o.w+w)/2,o.y+(o.h+h)/2];
    }
    let l=Infinity,t=Infinity,r=-Infinity,b=-Infinity;
    for(let i=0;i<o.pts.length;i+=2){
      l=Math.min(l,o.pts[i]);r=Math.max(r,o.pts[i]);t=Math.min(t,o.pts[i+1]);b=Math.max(b,o.pts[i+1]);
    }
    const d=o.w/2;return [l-d,t-d,r+d,b+d];
  }
  function box(list) {
    return list.map(bounds).reduce(([l,t,r,b],[x,y,u,v])=>[Math.min(l,x),Math.min(t,y),Math.max(r,u),Math.max(b,v)]);
  }
  function transform(o,cx,cy,dx,dy,scale=1,angle=0) {
    const a=angle*Math.PI/180, c=scale*Math.cos(a),s=scale*Math.sin(a);
    const map=(x,y)=>[cx+dx+(x-cx)*c-(y-cy)*s,cy+dy+(x-cx)*s+(y-cy)*c];
    if(stroke(o)){
      const pts=[];
      for(let i=0;i<o.pts.length;i+=2) pts.push(...map(o.pts[i],o.pts[i+1]));
      return {...o,w:o.w*scale,pts};
    }
    const [x,y]=map(o.x+o.w/2,o.y+o.h/2),w=o.w*scale,h=o.h*scale;
    const out={...o,x:x-w/2,y:y-h/2,w,h,angle:(o.angle+angle)%360};
    if(o.type==='text')out.size=o.size*scale;
    return out;
  }
  function inside(poly,x,y) {
    let hit=false;
    for(let i=0,j=poly.length-2;i<poly.length;j=i,i+=2) {
      if ((poly[i+1]>y)!==(poly[j+1]>y) &&
          x<(poly[j]-poly[i])*(y-poly[i+1])/(poly[j+1]-poly[i+1])+poly[i])hit=!hit;
    }
    return hit;
  }
  // Clip every segment against the circular eraser. Also cuts long segments
  // whose stored endpoints BOTH fall outside it. Preserve pressure at each cut.
  function erase(items,x,y,r,partial,mint) {
    let changed=false;
    const out=[];
    for(const o of items) {
      if(!stroke(o)||o.locked){out.push(o);continue;}
      const radius=r+o.w/2, pts=o.pts, pieces=[];
      let cut=false, path=null;
      function segment(i,a,b) {
        if(!path){
          path={...o,pts:[]};
          if(o.pressure)path.pressure=[];
          pieces.push(path);
        }
        for(const t of path.pts.length?[b]:[a,b]){
          path.pts.push(pts[i]+(pts[i+2]-pts[i])*t,pts[i+1]+(pts[i+3]-pts[i+1])*t);
          if(path.pressure)path.pressure.push(o.pressure[i/2]*(1-t)+o.pressure[i/2+1]*t);
        }
      }
      for(let i=0;i+3<pts.length;i+=2){
        const u=pts[i]-x,v=pts[i+1]-y,dx=pts[i+2]-pts[i],dy=pts[i+3]-pts[i+1];
        const a=dx*dx+dy*dy,b=u*dx+v*dy,c=u*u+v*v-radius*radius;
        const d=b*b-a*c;
        let lo=1,hi=0;
        if(!a&&c<0){lo=0;hi=1;}
        else if(a&&d>0){lo=Math.max(0,(-b-Math.sqrt(d))/a);hi=Math.min(1,(-b+Math.sqrt(d))/a);}
        if(hi<=lo){if(partial)segment(i,0,1);continue;}
        cut=true;
        if(!partial)break;
        if(lo>0)segment(i,0,lo);
        path=null;
        if(hi<1)segment(i,hi,1);
      }
      if(!cut)out.push(o);
      else{
        changed=true;
        pieces.forEach((part,i)=>{if(i)part.id=mint();out.push(part);});
      }
    }
    return changed?out:items;
  }
  global.TrackCanvas={H,PT,mime,page,book,validate,filter,compact,category,pack,unpack,pdfWriter,embedded,
    stroke,bounds,box,transform,inside,erase};
})(window);
