import {renderMdzipMarkdown} from '@mdzip/renderer';

export function parsePage(text) {
  const template=document.createElement('template');
  template.innerHTML=renderMdzipMarkdown(text,{sanitize:true});
  const body=template.content;
  for(const el of body.querySelectorAll('source,video,audio,object,embed,form,iframe,meta,link,base,style,script,button,select,textarea')) el.remove();
  for(const el of body.querySelectorAll('[srcset],[background],[poster]')) {
    for(const attr of ['srcset','background','poster']) el.removeAttribute(attr);
  }
  return body;
}

// Use the same block boundaries before attaching images or diagram controls.
// A phrase may cross inline emphasis, links or syntax highlighting spans.
function* blocks(body) {
  const walker=document.createTreeWalker(body,NodeFilter.SHOW_TEXT);
  let group, index=0, heading='';
  for(let node=walker.nextNode();node;node=walker.nextNode()) {
    const parent=node.parentElement;
    if(!parent || parent.closest('[hidden]')) continue;
    const block=parent.closest('p,h1,h2,h3,h4,h5,h6,pre,li,td,th,dt,dd,blockquote,div') || parent;
    if(block!==group?.block) {
      if(group) yield group;
      if(/^H[1-6]$/.test(block.tagName)) heading=block.textContent.trim().slice(0,160);
      group={block,index:index++,heading,nodes:[],text:''};
    }
    group.nodes.push(node);
    group.text+=node.data;
  }
  if(group) yield group;
}

export function highlight(body, hit) {
  if(!hit || hit.index<0) return;
  for(const group of blocks(body)) {
    if(group.index!==hit.index) continue;
    if(group.text.slice(hit.start,hit.end)!==hit.text) return;
    let pos=0;
    for(const node of group.nodes) {
      const start=Math.max(0,hit.start-pos), end=Math.min(node.length,hit.end-pos);
      pos+=node.length;
      if(start>=end) continue;
      const range=document.createRange();
      range.setStart(node,start);
      range.setEnd(node,end);
      const mark=document.createElement('mark');
      mark.className='match';
      range.surroundContents(mark);
    }
    return;
  }
}

const input=document.querySelector('#query'), results=document.querySelector('#results');
const summary=document.querySelector('#summary'), panel=document.querySelector('#search');
const find=document.querySelector('#find');
let job=0, timer, run, continueSearch;

function cancel() {
  clearTimeout(timer);
  ++job;
  continueSearch?.();
  continueSearch=null;
  results.replaceChildren();
}

export function closeSearch(reset=false) {
  cancel();
  panel.hidden=true;
  find.setAttribute('aria-expanded','false');
  if(reset) {
    input.value='';
    run=null;
  }
}

export function showSearch(archive,docs,visit) {
  panel.hidden=false;
  find.setAttribute('aria-expanded','true');
  input.focus();
  input.select();
  run=async()=>{
    const query=input.value.trim(), ticket=++job;
    results.replaceChildren();
    summary.textContent=query?'Searching…':'Find text, headings, code or page names.';
    if(!query) return;
    const re=new RegExp(query.replace(/[.*+?^$()|[\]\\]/g,'\\$&'),'giu');
    let count=0, skipped=0, lastYield=performance.now();
    function more() {
      const button=document.createElement('button');
      button.textContent='Show more results';
      button.className='more';
      summary.textContent='Showing '+count+' results';
      results.append(button);
      return new Promise(resolve=>{
        continueSearch=resolve;
        button.onclick=()=>{
          button.remove();
          summary.textContent='Searching…';
          continueSearch=null;
          resolve();
        };
      });
    }
    function add(path,heading,index,text,match) {
      const start=match.index, end=start+match[0].length;
      const button=document.createElement('button'), label=document.createElement('small');
      const mark=document.createElement('mark');
      label.textContent=heading?path+'  /  '+heading:path;
      mark.textContent=match[0];
      button.append(label,(start>42?'…':'')+text.slice(Math.max(0,start-42),start),
        mark,text.slice(end,end+72)+(end+72<text.length?'…':''));
      const hit={index,start,end,text:match[0]};
      button.onclick=()=>visit(path,{hit});
      results.append(button);
      ++count;
    }
    for(const doc of docs) {
      if(ticket!==job) return;
      if(doc.byteSize>2*1048576) { ++skipped; continue; }
      try {
        const text=await archive.readText(doc.path);
        if(ticket!==job) return;
        const pathMatch=doc.path.matchAll(re).next().value;
        if(pathMatch) {
          if(count && count%100===0) await more();
          if(ticket!==job) return;
          add(doc.path,'',-1,doc.path,pathMatch);
        }
        for(const group of blocks(parsePage(text))) {
          for(const m of group.text.matchAll(re)) {
            if(count && count%100===0) await more();
            if(ticket!==job) return;
            add(doc.path,group.heading,group.index,group.text,m);
          }
        }
      } catch { ++skipped; }
      if(performance.now()-lastYield>16) {
        await new Promise(resolve=>setTimeout(resolve,0));
        lastYield=performance.now();
      }
    }
    if(ticket!==job) return;
    summary.textContent=count+' result'+(count===1?'':'s')+
      (skipped?' · '+skipped+' pages skipped':'');
  };
  run();
}

input.oninput=()=>{
  cancel();
  summary.textContent='Searching…';
  timer=setTimeout(run,160);
};
panel.onkeydown=e=>{
  if(e.key==='Enter' && e.target===input) results.firstChild?.click();
  if(!['ArrowDown','ArrowUp'].includes(e.key)) return;
  e.preventDefault();
  const next=e.key==='ArrowDown'?(e.target===input?results.firstChild:e.target.nextElementSibling):
    (e.target.previousElementSibling || input);
  next?.focus();
};
document.querySelector('#dismiss').onclick=()=>{closeSearch();find.focus();};
