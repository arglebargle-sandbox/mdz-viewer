import {slugifyMdzipHeading} from '@mdzip/renderer';
import {parsePage,renderMath} from './markdown.js';
import {highlight} from './search.js';
import {bindFootnotes} from './footnotes.js';

const MiB=1048576;
const canonical=s=>s.normalize('NFC').toLowerCase();
const headings='h1,h2,h3,h4,h5,h6';

export const imagePath=path=>/\.(png|gif|jpe?g|webp|svg|avif|bmp)$/i.test(path);

function anchorName(fragment) {
  try { return decodeURIComponent(fragment); } catch { return fragment; }
}

export function findAnchor(body,fragment) {
  const name=anchorName(fragment);
  const exact=[...body.querySelectorAll('[id]')].find(el=>el.id===name);
  if(exact) return exact;
  const slug=slugifyMdzipHeading(name);
  return [...body.querySelectorAll(headings)].find(el=>
    !el.closest('.embed') && (canonical(el.textContent.trim())===canonical(name) || (slug && el.id===slug)));
}

// Keep only strings during validation, not the parsed page or its images.
export function anchorIndex(body) {
  const ids=new Set([...body.querySelectorAll('[id]')].map(el=>el.id));
  const titles=new Set(),slugs=new Set();
  for(const el of body.querySelectorAll(headings)) {
    titles.add(canonical(el.textContent.trim()));
    if(el.id) slugs.add(el.id);
  }
  return (fragment,section)=>{
    const name=anchorName(fragment);
    if(ids.has(name)) return !section || slugs.has(name);
    return titles.has(canonical(name)) || slugs.has(slugifyMdzipHeading(name));
  };
}

// Resolve only against the archive index. A short name must be unique after
// trying an exact sibling and an archive-root path. Never guess on collisions.
export function pageIndex(docs) {
  const paths=new Map(),names=new Map();
  function add(map,key,entry) {
    map.set(key,map.has(key)?null:entry);
  }
  for(const doc of docs) {
    const path=canonical(doc.path.replace(/\.(?:md|markdown)$/i,''));
    add(paths,path,doc);
    add(names,path.split('/').pop(),doc);
  }
  return (from,name)=>{
    if(!name) return docs.find(e=>e.path===from);
    const key=canonical(name.replace(/\.(?:md|markdown)$/i,''));
    if(!key || /[:\\\x00-\x1f]/.test(key)) return;
    const parts=key.startsWith('/')?[]:canonical(from).split('/').slice(0,-1);
    for(const part of key.split('/')) {
      if(part==='..') { if(!parts.length) return; parts.pop(); }
      else if(part && part!=='.') parts.push(part);
    }
    const local=parts.join('/');
    if(paths.has(local)) return paths.get(local);
    if(paths.has(key)) return paths.get(key);
    if(!key.includes('/')) return names.get(key);
  };
}

function limitSection(body,fragment) {
  const start=findAnchor(body,fragment);
  if(!start?.matches(headings)) return false;
  const level=Number(start.tagName[1]);
  const section=document.createDocumentFragment();
  for(let node=start;node;) {
    if(node!==start && node.matches(headings) && Number(node.tagName[1])<=level) break;
    const next=node.nextElementSibling;
    section.append(node);
    node=next;
  }
  body.replaceChildren(section);
  return true;
}

function internalLink(link,visit,path,fragment) {
  link.href='#';
  link.onclick=event=>{
    event.preventDefault();
    visit(path,{fragment});
  };
}

export async function preparePage({archive,entries,lookup,visit,path,text,hit,active}) {
  const images=new Map();
  let imageBytes=0,embedBytes=0,embeds=0;
  async function prepare(path,text,parents,fragment) {
    const body=parsePage(text);
    if(!parents.length) highlight(body,hit);
    bindFootnotes(body);
    if(parents.length) {
      body.querySelector('.metadata')?.remove();
      if(fragment && !limitSection(body,fragment)) throw Error('Section unavailable');
    }
    // Process every page while inert and relative to its own path, before nesting.
    for(const img of body.querySelectorAll('img')) {
      try {
        const t=archive.resolveLink(path,img.getAttribute('src')||'',undefined,{use:'embed'});
        if(t.kind!=='internal'||!imagePath(t.entry)) throw Error();
        if(!images.has(t.entry)) images.set(t.entry,await archive.readDataUri(t.entry));
        if(!active()) return;
        const uri=images.get(t.entry);
        imageBytes+=uri.length;
        if(imageBytes>64*MiB || !uri.startsWith('data:image/')) throw Error();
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
      if(link.dataset.preview) continue;
      const href=link.getAttribute('href');
      link.removeAttribute('href');
      if(/^https?:\/\//i.test(href)) {
        link.href=href; link.target='_blank'; link.rel='noopener noreferrer';
        continue;
      }
      try {
        const t=archive.resolveLink(path,href);
        if(t.kind==='internal' && entries.some(e=>e.isMarkdown && e.path===t.entry))
          internalLink(link,visit,t.entry,t.fragment);
      } catch {}
    }
    // Embedded ids are local to the source document. The parent keeps its anchors.
    if(parents.length) for(const el of body.querySelectorAll('[id]')) el.removeAttribute('id');
    for(const token of body.querySelectorAll('[data-wiki]')) {
      if(!active()) return;
      const [name,...heading]=token.dataset.wiki.split('#');
      const sectionName=heading.join('#').trim();
      const doc=lookup(path,name.trim());
      if(!doc) {
        token.className='missing';
        token.title=doc===null?'Ambiguous page name':'Page unavailable';
        continue;
      }
      const link=document.createElement('a');
      link.title=doc.path+(sectionName?'#'+sectionName:'');
      internalLink(link,visit,doc.path,sectionName);
      link.append(...token.childNodes);
      if(!token.dataset.embed) { token.replaceWith(link); continue; }
      const box=document.createElement('section');
      box.className='embed';
      link.className='embed-title';
      if(sectionName && link.textContent===token.dataset.wiki && !link.querySelector('mark'))
        link.textContent=name.trim()+' › '+sectionName;
      box.append(link);
      const p=token.parentElement;
      if(p?.matches('p') && p.childElementCount===1 && !p.textContent.trim()) p.replaceWith(box);
      else token.replaceWith(box);
      const chain=[...parents,path];
      let problem;
      if(chain.includes(doc.path)) problem='Circular embed';
      else if(chain.length>3) problem='Nesting limit reached';
      else if(++embeds>24 || doc.byteSize>2*MiB || (embedBytes+=doc.byteSize)>4*MiB) problem='Embed limit reached';
      else {
        try {
          const content=await archive.readText(doc.path);
          if(!active()) return;
          const child=await prepare(doc.path,content,chain,sectionName);
          if(!active()) return;
          box.append(child);
        } catch(e) { problem=e.message==='Section unavailable'?e.message:'Page unavailable'; }
      }
      if(problem) {
        const note=document.createElement('span');
        note.className='missing';
        note.textContent=problem;
        box.append(note);
      }
    }
    return body;
  }
  const body=await prepare(path,text,[]);
  if(!active()) return;
  renderMath(body);
  return body;
}
