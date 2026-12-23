import {MdzArchiveCore} from '@mdzip/core-js';
import {diagram} from './diagrams.js';
import {enhance,dismiss} from './inspect.js';
import {parsePage,highlight,showSearch,closeSearch} from './search.js';
import {closeMenu,clearMenu,makeMenu,toggleMenu} from './outline.js';

const $ = selector=>document.querySelector(selector);
const article=$('article'), nav=$('nav'), label=$('#name'), contents=$('#contents');
const back=$('#back'), forward=$('#forward'), find=$('#find');
const MiB=1048576;
let archive, entries, docs, page, diagrams=[], generation=0;
let previous=[], next=[], resume, currentHit, stopRestore=()=>{};
const getDark=()=>document.documentElement.style.colorScheme==='dark' ||
  (!document.documentElement.style.colorScheme && matchMedia('(prefers-color-scheme: dark)').matches);

export function theme(context) {
  if (!['light','dark'].includes(context?.theme)) return;
  const wasDark=getDark();
  document.documentElement.style.colorScheme=context.theme;
  if (wasDark!==getDark()) for(const item of diagrams) item.refreshTheme();
}

function resetPage() {
  stopRestore();
  dismiss();
  clearMenu();
  for(const item of diagrams) item.dispose();
  diagrams=[];
  article.replaceChildren();
}
export function clear() {
  ++generation;
  resetPage();
  closeSearch(true);
  archive=entries=docs=page=currentHit=null;
  find.disabled=back.disabled=forward.disabled=true;
  previous=[];
  next=[];
}
export function status(message, error=false) {
  const note=$('#status');
  note.hidden=!message;
  note.className=error?'error':'';
  note.textContent=message;
}

export function loading(name,reload) {
  resume=reload?(page?snapshot():resume):null;
  clear();
  label.textContent=name;
  label.title=name;
  status('Reading archive.');
}

// Anchor to the first visible block, so later layout shifts above it don't
// displace the reader. Retain the absolute offset if that block disappears.
function snapshot() {
  const blocks=[...article.children];
  const index=blocks.findIndex(el=>el.getBoundingClientRect().bottom>55);
  return {path:page,y:scrollY,index,offset:blocks[index]?.getBoundingClientRect().top,hit:currentHit,
    diagrams:diagrams.map(item=>item.state()),
    code:[...article.querySelectorAll('.codebox pre')].map(el=>[el.hidden,el.classList.contains('wrap')])};
}
function position(dest) {
  stopRestore();
  let target;
  if(dest.y!==undefined) {
    target=article.children[dest.index];
  } else if(dest.hit) {
    target=article.querySelector('mark.match');
    for(let el=target?.parentElement;el;el=el.parentElement) if(el.matches('details')) el.open=true;
  } else if(dest.heading!==undefined) {
    target=article.querySelectorAll('h1,h2,h3,h4,h5,h6')[dest.heading];
  } else if(dest.fragment) {
    let anchor=dest.fragment;
    try { anchor=decodeURIComponent(anchor); } catch {}
    target=[...article.querySelectorAll('[id]')].find(x=>x.id===anchor);
  }
  function align() {
    if(dest.y!==undefined) {
      if(target && dest.y>0) window.scrollBy(0,target.getBoundingClientRect().top-dest.offset);
      else window.scrollTo(0,dest.y);
    } else if(target) target.scrollIntoView({block:dest.hit?'center':'start'});
    else window.scrollTo(0,0);
  }
  align();
  if(!target && !dest.y) return;
  const observer=new ResizeObserver(align);
  observer.observe(article);
  const controller=new AbortController();
  const timer=setTimeout(()=>stopRestore(),3500);
  stopRestore=()=>{
    observer.disconnect();
    controller.abort();
    clearTimeout(timer);
    stopRestore=()=>{};
  };
  for(const event of ['keydown','pointerdown','wheel','touchstart'])
    window.addEventListener(event,stopRestore,{capture:true,passive:true,signal:controller.signal});
}

export async function read(bytes) {
  const ticket=generation;
  const a=await MdzArchiveCore.open(bytes);
  if(ticket!==generation) return;
  const list=a.listEntries();
  if(list.length>4096 || list.some(e=>!e.isDirectory && (!Number.isFinite(e.byteSize) || e.byteSize>16*MiB)) ||
    list.reduce((n,e)=>n+(e.byteSize||0),0)>64*MiB) throw Error('This archive exceeds the viewer’s size limits.');
  const first=await a.resolveEntryPoint();
  if(ticket!==generation) return;
  archive=a;
  entries=list;

  docs=list.filter(e=>e.isMarkdown && !/^(AGENTS|CLAUDE)\.md$/i.test(e.path));
  find.disabled=false;
  const saved=resume;
  resume=null;
  if(saved && list.some(e=>e.isMarkdown && e.path===saved.path && e.byteSize<=2*MiB))
    await visit(saved.path,saved);
  else await visit(first);
}

function record(from,direction) {
  if(from) {
    if(direction==='back') previous.pop();
    if(direction==='forward') next.pop();
    if(!direction) next=[];
    const stack=direction==='back'?next:previous;
    stack.push(from);
    if(stack.length>100) stack.shift();
  }
  back.disabled=!previous.length;
  forward.disabled=!next.length;
}
back.onclick=()=>{if(previous.length) visit(previous.at(-1).path,previous.at(-1),'back');};
forward.onclick=()=>{if(next.length) visit(next.at(-1).path,next.at(-1),'forward');};

async function visit(path,dest={},direction) {
  const ticket=++generation, a=archive;
  const from=page?snapshot():null;
  closeMenu();
  closeSearch();
  stopRestore();
  try {
    const doc=entries.find(e=>e.path===path);
    if(!doc?.isMarkdown || doc.byteSize>2*MiB) throw Error('Expected a Markdown page up to 2 MiB.');
    if(page===path && !dest.hit && !currentHit && dest.y===undefined) {
      status('');
      record(from,direction);
      position(dest);
      return;
    }
    if(!page) status('Loading document.');
    const text=await a.readText(path);
    if(ticket!==generation) return;
    const body=parsePage(text);
    highlight(body,dest.hit);
    // Resolve assets while the fragment is inert. The panel never requests remote images.
    const cache=new Map();
    let total=0;
    for(const img of body.querySelectorAll('img')) {
      try {
        const t=a.resolveLink(path,img.getAttribute('src')||'',undefined,{use:'embed'});
        if(t.kind!=='internal'||!(/\.(png|gif|jpe?g|webp|svg|avif|bmp)$/i.test(t.entry))) throw Error();
        if(!cache.has(t.entry)) cache.set(t.entry,await a.readDataUri(t.entry));
        if(ticket!==generation) return;
        const uri=cache.get(t.entry);
        total+=uri.length;
        if(total>64*MiB || !uri.startsWith('data:image/')) throw Error();
        img.src=uri;
        img.loading='lazy';
      } catch {
        const missing=document.createElement('span');
        missing.className='missing';
        missing.textContent='Image unavailable'+(img.alt?' · '+img.alt:'');
        img.replaceWith(missing);
      }
    }
    for(const link of body.querySelectorAll('a[href]')) {
      const href=link.getAttribute('href');
      link.removeAttribute('href');
      if(/^https?:\/\//i.test(href)) {
        link.href=href; link.target='_blank'; link.rel='noopener noreferrer';
        continue;
      }
      try {
        const t=a.resolveLink(path,href);
        if(t.kind==='internal' && entries.some(e=>e.isMarkdown && e.path===t.entry)) {
          link.href='#';
          link.onclick=e=>{
            e.preventDefault();
            visit(t.entry,{fragment:t.fragment});
          };
        }
      } catch {}
    }
    if(ticket!==generation) return;

    resetPage();
    page=path;
    currentHit=dest.hit;
    label.textContent=path;
    label.title=path;
    article.replaceChildren(body);
    status('');
    const blocks=article.querySelectorAll('pre > code.language-mermaid');
    for(const code of [...blocks].slice(0,64))
      diagrams.push(diagram(code,getDark,dest.diagrams?.[diagrams.length]));
    enhance(article);
    if(dest.code) article.querySelectorAll('.codebox').forEach((box,i)=>{
      const [collapsed,wrapped]=dest.code[i]||[];
      if(wrapped) box.querySelector('[aria-pressed]').click();
      if(collapsed) box.querySelector('[aria-expanded]').click();
    });
    makeMenu(docs,page,article,visit);
    record(from,direction);
    position(dest);
  } catch(e) { if(ticket===generation) status('Cannot open document. '+e.message,true); }
}

contents.onclick=()=>{closeSearch();toggleMenu();};
find.onclick=()=>{
  closeMenu();
  if($('#search').hidden) showSearch(archive,docs,visit);
  else closeSearch();
};
document.addEventListener('click',e=>{
  // Results may replace themselves while the click is still bubbling.
  const path=e.composedPath();
  if(!path.includes(nav) && !path.includes(contents)) closeMenu();
  if(!$('#search').hidden && !path.includes($('#search')) && !path.includes(find)) closeSearch();
});
document.addEventListener('keydown',e=>{
  if(e.defaultPrevented||e.isComposing||$('#inspect').open) return;
  if(e.key==='Escape') {
    if(!$('#search').hidden) {closeSearch();find.focus();}
    else if(!nav.hidden) {closeMenu();contents.focus();}
    else return;
  } else if(e.target.closest('input,select,textarea,[contenteditable]') || e.ctrlKey || e.metaKey) return;
  else if(e.altKey && e.key==='ArrowLeft' && !back.disabled) back.click();
  else if(e.altKey && e.key==='ArrowRight' && !forward.disabled) forward.click();
  else if(!e.altKey && e.key==='/' && !find.disabled) find.click();
  else if(!e.altKey && e.key==='o' && !contents.disabled) contents.click();
  else return;
  e.preventDefault();
});
for(const [name,delta] of [['smaller',-1],['bigger',1]]) $('#'+name).onclick=()=>{
  const size=parseFloat(getComputedStyle(article).fontSize)+delta;
  document.documentElement.style.setProperty('--size',Math.max(12,Math.min(26,size))+'px');
};
