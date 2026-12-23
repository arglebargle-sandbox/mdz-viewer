import {renderMdzipMarkdown,slugifyMdzipHeading} from '@mdzip/renderer';
import katex from 'katex';

// Hold TeX outside Markdown parsing. In particular, underscores, backslashes
// and angle brackets are meaningful to both parsers. Never interpolate TeX as HTML.
function protectMath(text) {
  if(!text.includes('$')) return {text,formulas:[]};
  const prefix='MDZM'+crypto.getRandomValues(new Uint32Array(2)).join('X')+'Q';
  const formulas=[];
  const pattern=/^ {0,3}(\x60{3,}|~{3,})[^\n]*\n[^]*?(?:^ {0,3}\1[\x60~]*[ \t]*$|(?![^]))|(\x60+)[^\x60]*?\2|\\\$|\$\$([\s\S]{1,8192}?)\$\$|(?<![\w$])\$(?![\s$])((?:\\[^\n]|[^$\\\n]){1,2048}?)(?<!\s)\$(?![\d$])/gm;
  text=text.replace(pattern,(raw,fence,code,block,inline)=>{
    if(block===undefined && inline===undefined || formulas.length>=256) return raw;
    return prefix+(formulas.push({raw,tex:(block??inline).trim(),display:block!==undefined})-1)+'Z';
  });
  return {text,prefix,formulas};
}

function inlineMarkup(body,math) {
  const marker=math.prefix && new RegExp(math.prefix+'(\\d+)Z','g');
  const restore=s=>marker?s.replace(marker,(raw,n)=>math.formulas[n]?.raw??raw):s;
  // Attribute values bypass text-node processing. URLs are subsequently
  // checked by the archive resolver while the document is still inert.
  if(marker) for(const el of body.querySelectorAll('[alt],[title],a[href],img[src]')) {
    for(const attr of ['alt','title','href','src']) {
      const value=el.getAttribute(attr);
      if(value?.includes(math.prefix)) el.setAttribute(attr,restore(value));
    }
  }
  const walker=document.createTreeWalker(body,NodeFilter.SHOW_TEXT);
  const nodes=[];
  while(walker.nextNode()) nodes.push(walker.currentNode);
  const syntax=/(?<embed>!?)\[\[(?<wiki>[^\[\]\n]{1,512})\]\]/g;
  const expression=math.prefix?new RegExp(math.prefix+'(?<formula>\\d+)Z|'+syntax.source,'g'):syntax;
  // Pair delimiters in the same paragraph even across emphasis or links.
  const pending=new Map(),pairs=[];
  for(const node of nodes) {
    const parent=node.parentElement;
    if(!parent || parent.closest('pre,code,kbd,samp,textarea')) continue;
    for(const match of node.data.matchAll(/(?<![=])==(?!=)|\n/g)) {
      if(match[0]==='\n') { pending.delete(parent); continue; }
      const start=pending.get(parent);
      if(!start) pending.set(parent,{node,index:match.index});
      else {
        pending.delete(parent);
        pairs.push({start,node,index:match.index});
        if(pairs.length>=4096) break;
      }
    }
    if(pairs.length>=4096) break;
  }
  for(const {start,node,index} of pairs.reverse()) {
    node.deleteData(index,2);
    start.node.deleteData(start.index,2);
    const range=document.createRange();
    range.setStart(start.node,start.index);
    range.setEnd(node,node===start.node?index-2:index);
    range.surroundContents(document.createElement('mark'));
  }
  if(pairs.length) {
    nodes.length=0;
    walker.currentNode=body;
    while(walker.nextNode()) nodes.push(walker.currentNode);
  }
  for(const node of nodes) {
    const parent=node.parentElement;
    if(!parent) continue;
    const literal=parent.closest('pre,code,kbd,samp,textarea');
    const parts=[];
    let start=0;
    for(const m of node.data.matchAll(expression)) {
      let item;
      if(m.groups.formula!==undefined) {
        const formula=math.formulas[Number(m.groups.formula)];
        if(!formula) continue;
        if(literal) item=formula.raw;
        else {
          item=document.createElement('span');
          item.className=formula.display?'formula display':'formula';
          item.dataset.tex=formula.tex;
          item.textContent=formula.raw;
        }
      } else if(literal) continue;
      else {
        if(parent.closest('a')) continue;
        const [target,...alias]=restore(m.groups.wiki).split('|');
        if(!target.trim()) continue;
        item=document.createElement('span');
        item.dataset.wiki=target.trim();
        item.dataset.embed=m.groups.embed;
        item.textContent=alias.join('|').trim()||target.trim();
      }
      parts.push(node.data.slice(start,m.index),item);
      start=m.index+m[0].length;
      if(parts.length>=8192) break;
    }
    if(parts.length) node.replaceWith(...parts,restore(node.data.slice(start)));
  }
}

function callouts(body) {
  for(const quote of body.querySelectorAll('blockquote')) {
    const p=quote.firstElementChild;
    if(p?.tagName!=='P' || p.firstChild?.nodeType!==Node.TEXT_NODE) continue;
    const header=p.firstChild.data.match(/^\[!([a-z][\w-]{0,31})\]([+-]?)[ \t]*/i);
    if(!header) continue;
    const kind=header[1].toLowerCase(),fold=header[2];
    const box=document.createElement(fold?'details':'aside');
    box.className='callout';
    box.dataset.kind=kind;
    if(fold) box.open=fold==='+';
    const title=document.createElement(fold?'summary':'div');
    title.className='callout-title';
    p.firstChild.deleteData(0,header[0].length);
    while(p.firstChild) {
      const child=p.firstChild;
      if(child.nodeName==='BR') { child.remove(); break; }
      if(child.nodeType===Node.TEXT_NODE && child.data.includes('\n')) {
        const rest=child.splitText(child.data.indexOf('\n'));
        rest.deleteData(0,1);
        title.append(child);
        break;
      }
      title.append(child);
    }
    if(!title.textContent.trim()) title.textContent=kind[0].toUpperCase()+kind.slice(1);
    if(!p.textContent.trim() && !p.childElementCount) p.remove();
    quote.replaceWith(box);
    box.append(title,...quote.childNodes);
  }
}

export function parsePage(source) {
  const text=source.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
  const meta=text.match(/^---[ \t]*\n([\s\S]*?)(?<=\n)(?:---|\.\.\.)[ \t]*(?:\n|$)/);
  const math=protectMath(meta?text.slice(meta[0].length):text);
  const template=document.createElement('template');
  template.innerHTML=renderMdzipMarkdown(math.text,{sanitize:true});
  const body=template.content;
  for(const el of body.querySelectorAll('source,video,audio,object,embed,form,iframe,meta,link,base,style,script,button,select,textarea')) el.remove();
  for(const el of body.querySelectorAll('[srcset],[background],[poster]')) {
    for(const attr of ['srcset','background','poster']) el.removeAttribute(attr);
  }
  callouts(body);
  inlineMarkup(body,math);
  // Use visible heading text, never the unpredictable math placeholder, for anchors.
  for(const h of body.querySelectorAll('h1,h2,h3,h4,h5,h6'))
    if(math.prefix && h.id.includes(math.prefix.toLowerCase())) h.id=slugifyMdzipHeading(h.textContent);
  if(meta) {
    const panel=document.createElement('details'), title=document.createElement('summary'), yaml=document.createElement('div');
    panel.className='metadata';
    title.textContent='Properties · YAML';
    yaml.textContent=meta[1].trimEnd();
    panel.append(title,yaml);
    body.prepend(panel);
  }
  return body;
}

export function renderMath(body) {
  let count=0;
  for(const el of body.querySelectorAll('[data-tex]')) {
    if(++count>256 || el.querySelector('mark.match')) continue;
    const source=el.textContent;
    try {
      let blocked=false;
      katex.render(el.dataset.tex,el,{displayMode:el.classList.contains('display'),
        trust:()=>{blocked=true;return false;},
        throwOnError:true,strict:'error',maxSize:20,maxExpand:400,macros:Object.create(null)});
      if(blocked) throw Error('Untrusted command');
    } catch {
      el.textContent=source;
      el.classList.add('invalid');
      el.title='Could not typeset this expression';
    }
  }
}
