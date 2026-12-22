import {MdzArchiveCore} from '@mdzip/core-js';
import {renderMdzipMarkdown} from '@mdzip/renderer';
import {diagram} from './diagrams.js';

const $ = selector=>document.querySelector(selector);
const article=$('article'), nav=$('nav'), label=$('#name'), contents=$('#contents');
const MiB=1048576;
let archive, entries, page, diagrams=[], generation=0;
const getDark=()=>document.documentElement.style.colorScheme==='dark' ||
  (!document.documentElement.style.colorScheme && matchMedia('(prefers-color-scheme: dark)').matches);

export function theme(context) {
  if (!['light','dark'].includes(context?.theme)) return;
  const wasDark=getDark();
  document.documentElement.style.colorScheme=context.theme;
  if (wasDark!==getDark()) for(const item of diagrams) item.refreshTheme();
}
function closeMenu() { nav.hidden=true; contents.setAttribute('aria-expanded','false'); }
function clear() {
  ++generation;
  closeMenu();
  contents.disabled=true;
  for(const item of diagrams) item.dispose();
  diagrams=[];
  article.replaceChildren();
  nav.replaceChildren();
}
export function status(message, error=false) {
  const note=$('#status');
  note.hidden=!message;
  note.className=error?'error':'';
  note.textContent=message;
}
export function loading(name) {
  clear();
  label.textContent=name;
  status('Reading archive…');
}
function scroll(fragment) {
  let anchor=fragment;
  try { anchor=decodeURIComponent(fragment); } catch {}
  const el=anchor && [...article.querySelectorAll('[id]')].find(x=>x.id===anchor);
  if(el) el.scrollIntoView();
  else window.scrollTo(0,0);
}
function makeMenu() {
  nav.replaceChildren();
  function add(tag,title,action) {
    const el=document.createElement(tag);
    el.textContent=title;
    if(action) el.onclick=()=>{closeMenu(); action();};
    nav.append(el);
    return el;
  }
  const docs=entries.filter(e=>e.isMarkdown && !/^(AGENTS|CLAUDE)\.md$/i.test(e.path));
  if(docs.length>1) {
    add('strong','Documents');
    for(const e of docs) add('button',e.path,()=>navigate(e.path)).setAttribute('aria-current',String(page===e.path));
  }
  const headings=article.querySelectorAll('h1,h2,h3,h4');
  if(headings.length) add('strong','On this page');
  for(const h of headings) {
    const button=add('button',h.textContent,()=>h.scrollIntoView());
    button.style.paddingLeft=(Number(h.tagName[1])*10)+'px';
  }
  contents.disabled=!nav.childElementCount;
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
  await navigate(first);
}
async function navigate(path,fragment='') {
  const ticket=++generation, a=archive;
  closeMenu();
  status('Loading document…');
  try {
    const doc=entries.find(e=>e.path===path);
    if(!doc?.isMarkdown || doc.byteSize>2*MiB) throw Error('Expected a Markdown page up to 2 MiB.');
    const text=await a.readText(path);
    if(ticket!==generation) return;
    const template=document.createElement('template');
    template.innerHTML=renderMdzipMarkdown(text,{sanitize:true});
    const body=template.content;
    for(const el of body.querySelectorAll('source,video,audio,object,embed,form,iframe,meta,link,base,style,script,button,select,textarea')) el.remove();
    for(const el of body.querySelectorAll('[srcset],[background],[poster]')) {
      for(const attr of ['srcset','background','poster']) el.removeAttribute(attr);
    }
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
            if(t.entry===page) scroll(t.fragment||''); else navigate(t.entry,t.fragment||'');
          };
        }
      } catch {}
    }
    if(ticket!==generation) return;
    clear();
    page=path;
    label.textContent=path;
    label.title=path;
    article.replaceChildren(body);
    status('');
    makeMenu();
    const blocks=article.querySelectorAll('pre > code.language-mermaid');
    for(const code of [...blocks].slice(0,64)) diagrams.push(diagram(code,getDark));
    scroll(fragment);
  } catch(e) { if(ticket===generation) status('Cannot open document. '+e.message,true); }
}
contents.onclick=()=>{
  nav.hidden=!nav.hidden;
  contents.setAttribute('aria-expanded',String(!nav.hidden));
};
document.addEventListener('click',e=>{if(!nav.contains(e.target)&&!contents.contains(e.target)) closeMenu();});
document.addEventListener('keydown',e=>{if(e.key==='Escape') closeMenu();});
for(const [name,delta] of [['smaller',-1],['bigger',1]]) $('#'+name).onclick=()=>{
  const size=parseFloat(getComputedStyle(article).fontSize)+delta;
  document.documentElement.style.setProperty('--size',Math.max(12,Math.min(26,size))+'px');
};
export {clear};
