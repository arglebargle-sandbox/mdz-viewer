import {imagePath} from './pages.js';
import {validateArchive} from './validate.js';

const $=id=>document.getElementById(id);
const dialog=$('archive-panel'),tabs=[...dialog.querySelectorAll('[role=tab]')];
const panels=tabs.map(tab=>$(tab.getAttribute('aria-controls')));
let data,session,currentPage;

function add(parent,tag,text,cls) {
  const el=document.createElement(tag);
  if(cls) el.className=cls;
  if(text!==undefined) el.textContent=text;
  parent.append(el);
  return el;
}
function size(n) {
  if(n<1024) return n+' B';
  return n<1048576?(n/1024).toFixed(1)+' KiB':(n/1048576).toFixed(1)+' MiB';
}
function count(n,label) { return n+' '+label+(n===1?'':'s'); }
function close() {
  session?.abort();
  session=null;
  dialog.close();
  for(const panel of panels) {
    panel.replaceChildren();
    panel.removeAttribute('aria-busy');
  }
  $('archive-name').textContent='';
}
$('archive-close').onclick=close;
dialog.oncancel=e=>{ e.preventDefault(); close(); };

export function setInspector(next) {
  close();
  data=next;
  $('archive').disabled=!data;
}

function pageLink(parent,path,title) {
  const link=add(parent,'button',title,'archive-link');
  link.title=path;
  link.dir='auto';
  link.onclick=()=>{
    close();
    if(path!==currentPage) data.visit(path);
  };
  if(path===currentPage) link.setAttribute('aria-current','page');
  return link;
}

async function overview(panel,signal) {
  const {archive,entries,docs,first,size:bytes}=data;
  const manifestFile=entries.find(e=>e.path==='manifest.json');
  const manifest=await archive.readManifest().catch(()=>null);
  if(signal.aborted) return;
  if(manifest?.title) add(panel,'h2',manifest.title.slice(0,512),'archive-book').dir='auto';
  const stats=add(panel,'div',undefined,'archive-stats');
  for(const [label,value] of [['Files',entries.length],['Pages',docs.length],['Images',entries.filter(e=>imagePath(e.path)).length]]) {
    const item=add(stats,'div');
    add(item,'strong',value);
    add(item,'span',label);
  }
  const list=add(panel,'dl');
  function row(key,text) {
    add(list,'dt',key);
    return add(list,'dd',text?.slice(0,512));
  }
  if(first && docs.some(e=>e.path===first && e.byteSize<=2*1048576)) pageLink(row('Entry point'),first,first);
  else if(first) row('Entry point',first);
  else row('Entry point','Unresolved · see Validation');
  row('Archive size',size(bytes));
  row('Unpacked',size(entries.reduce((n,e)=>n+e.byteSize,0)));
  if(manifest) {
    row('Mode',manifest.mode||'document (default)');
    if(manifest.spec?.version) row('MDZip spec',manifest.spec.version);
    if(manifest.version) row('Version',manifest.version);
    if(manifest.author?.name) row('Author',manifest.author.name);
    if(manifest.language) row('Language',manifest.language);
  }
  if(!manifestFile) {
    add(panel,'p','No manifest.json. The reader uses the archive’s default entry point.','archive-hint');
    return;
  }
  const raw=add(panel,'details',undefined,'archive-raw');
  add(raw,'summary','manifest.json · '+size(manifestFile.byteSize));
  raw.ontoggle=async()=>{
    if(!raw.open || raw.querySelector('pre')) return;
    const pre=add(raw,'pre','Reading…');
    if(manifestFile.byteSize>256*1024) {
      pre.textContent='Manifest preview limited to files up to 256 KiB.';
      return;
    }
    const text=await archive.readText(manifestFile.path).catch(()=>null);
    if(!signal.aborted) pre.textContent=text??'Manifest unavailable';
  };
}

function files(panel,signal) {
  const {archive,entries,docs}=data;
  const pages=new Set(docs.filter(e=>e.byteSize<=2*1048576));
  const input=add(panel,'input');
  input.type='search';
  input.placeholder='Filter by file or folder name';
  input.setAttribute('aria-label','Filter archive files');
  const summary=add(panel,'div',undefined,'archive-hint');
  summary.setAttribute('role','status');
  const tree=add(panel,'div',undefined,'archive-tree');
  // Decode thumbnails only for visible rows. Limit the total data retained
  // and discard completed reads if the user filtered or closed this view.
  let remaining=8*1048576;
  const observer=new IntersectionObserver(rows=>{
    for(const row of rows) {
      if(!row.isIntersecting) continue;
      const icon=row.target;
      observer.unobserve(icon);
      const file=entries[Number(icon.dataset.index)];
      if(file.byteSize>remaining || signal.aborted || !icon.isConnected) continue;
      remaining-=file.byteSize;
      archive.readDataUri(file.path).then(uri=>{
        if(!icon.isConnected || signal.aborted || !uri.startsWith('data:image/')) return;
        const img=new Image();
        img.alt='';
        img.onload=()=>icon.replaceChildren(img);
        img.src=uri;
      }).catch(()=>{ /* Keep the type label when a thumbnail is unavailable. */ });
    }
  },{root:panel});
  signal.addEventListener('abort',()=>observer.disconnect(),{once:true});

  function fileRow(parent,index,name) {
    const file=entries[index], readable=pages.has(file);
    const row=add(parent,'div',undefined,'archive-file');
    const ext=name.includes('.')?name.split('.').pop().slice(0,4).toUpperCase():'FILE';
    const icon=add(row,'span',ext,'archive-kind');
    icon.setAttribute('aria-hidden','true');
    if(imagePath(file.path) && file.byteSize<=2*1048576) {
      icon.dataset.index=index;
      observer.observe(icon);
    }
    const label=readable?pageLink(row,file.path,name):add(row,'span',name);
    label.dir='auto';
    label.title=file.path;
    if(readable && file.path===currentPage) row.classList.add('current');
    const bytes=add(row,'small',size(file.byteSize));
    bytes.title=file.byteSize.toLocaleString()+' bytes';
  }

  // Build one directory at a time, including implicit folders in flat ZIPs.
  function branch(parent,indexes,prefix) {
    const folders=new Map(),leaves=[];
    for(const i of indexes) {
      const path=entries[i].path.slice(prefix.length);
      const slash=path.indexOf('/');
      if(slash<0) { leaves.push(i); continue; }
      const folder=path.slice(0,slash);
      if(!folders.has(folder)) folders.set(folder,[]);
      folders.get(folder).push(i);
    }
    for(const [folder,items] of folders) {
      const group=add(parent,'details');
      const title=add(group,'summary',folder);
      add(title,'small',count(items.length,'file'));
      group.ontoggle=()=>{
        if(!group.open || group.childElementCount>1) return;
        branch(add(group,'div'),items,prefix+folder+'/');
      };
    }
    for(const i of leaves) fileRow(parent,i,entries[i].path.slice(prefix.length));
  }
  const indexes=entries.map((_,i)=>i);
  function render() {
    const query=input.value.trim().toLowerCase();
    observer.disconnect();
    remaining=8*1048576;
    tree.replaceChildren();
    const matches=query?indexes.filter(i=>entries[i].path.toLowerCase().includes(query)):indexes;
    summary.textContent=count(matches.length,'file')+' · Select a Markdown page to read it.';
    if(!matches.length) add(tree,'p','No matching files.');
    else if(query) for(const i of matches) fileRow(tree,i,entries[i].path);
    else branch(tree,indexes,'');
  }
  input.oninput=render;
  render();
}

async function validation(panel,signal) {
  const {docs}=data;
  const readable=new Set(docs.filter(e=>e.byteSize<=2*1048576).map(e=>e.path));
  const summary=add(panel,'div','Checking archive…','archive-result');
  summary.setAttribute('role','status');
  const result=await validateArchive(data,signal,n=>{
    summary.textContent='Checking pages · '+n+' of '+docs.length;
  });
  if(signal.aborted) return;
  const {errors,warnings,checked,issues}=result;
  summary.classList.toggle('problems',errors>0);
  summary.textContent=errors+warnings?count(errors,'error')+' · '+count(warnings,'warning'):'No issues found';
  add(panel,'p',checked+' of '+count(docs.length,'page')+' checked · Manifest, internal links, images and wiki references. External links are not tested.','archive-hint');
  for(const {level,message,source,target} of issues) {
    const item=add(panel,'div',undefined,'archive-issue');
    add(item,'strong',level,level==='Error'?'bad':'');
    add(item,'span',message);
    if(target) add(item,'code',target).dir='auto';
    if(source) {
      if(readable.has(source)) pageLink(item,source,source);
      else add(item,'small',source);
    }
  }
  if(issues.length<errors+warnings) add(panel,'p','Showing the first '+issues.length+' issues.','archive-hint');
}

function select(index) {
  tabs.forEach((tab,i)=>{
    tab.setAttribute('aria-selected',String(i===index));
    tab.tabIndex=i===index?0:-1;
    panels[i].hidden=i!==index;
  });
  const panel=panels[index];
  if(panel.childElementCount || panel.hasAttribute('aria-busy')) return;
  const {signal}=session;
  panel.setAttribute('aria-busy','true');
  Promise.resolve().then(()=>{
    if(!signal.aborted) return [overview,files,validation][index](panel,signal);
  }).catch(()=>{
    if(!signal.aborted) panel.textContent='Could not inspect this archive.';
  }).finally(()=>{
    if(!signal.aborted) panel.removeAttribute('aria-busy');
  });
}

tabs.forEach((tab,index)=>{
  tab.onclick=()=>select(index);
  tab.onkeydown=e=>{
    const to={ArrowRight:(index+1)%tabs.length,ArrowLeft:(index+tabs.length-1)%tabs.length,Home:0,End:tabs.length-1}[e.key];
    if(typeof to!=='number') return;
    e.preventDefault();
    tabs[to].focus();
    select(to);
  };
});

export function showInspector(page) {
  if(!data || dialog.open) return;
  session=new AbortController();
  currentPage=page;
  $('archive-name').textContent=data.name;
  select(0);
  dialog.showModal();
  tabs[0].focus();
}
