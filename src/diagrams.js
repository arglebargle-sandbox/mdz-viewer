import {inspect} from './inspect.js';
import {mount} from 'pele';
import DOMPurify from 'dompurify';

let nextId = 0, mermaid;
const maxSourceLength = 48000, maxEdges = 800;
function clean(svg) {
  const tree = DOMPurify.sanitize(svg, {
    USE_PROFILES:{svg:true, svgFilters:true}, RETURN_DOM_FRAGMENT:true,
    FORBID_TAGS:['foreignObject','script','image','animate','set','animateMotion','animateTransform']
  });
  for (const a of tree.querySelectorAll('a')) {
    a.removeAttribute('href');
    a.removeAttributeNS('http://www.w3.org/1999/xlink','href');
  }
  return tree.firstElementChild;
}

async function official() {
  mermaid ??= import('mermaid').then(({createMermaid}) => {
    const api = createMermaid();
    api.initialize({startOnLoad:false,securityLevel:'strict',
      limits:{maxSourceLength,maxEdges,maxNodes:1000,maxOutputLength:4000000}});
    return api;
  });
  return mermaid;
}

export function diagram(code, getDark, saved) {
  const source = code.textContent.trim();
  const frame = document.createElement('figure');
  frame.className = 'diagram';
  frame.innerHTML = '<div class="bar"><span></span><select aria-label="Diagram renderer"><option value="auto">Auto</option><option value="pele">Pele</option><option value="mermaid">Mermaid.js</option></select><button aria-pressed="false">Source</button></div><div class="canvas"></div><div class="error" hidden></div><pre hidden></pre>';
  const [label, select, button, canvas, error, pre] = ['span','select','button','.canvas','.error','pre'].map(s=>frame.querySelector(s));
  const expand=document.createElement('button');
  expand.textContent='Expand';
  expand.setAttribute('aria-label','Expand diagram');
  expand.onclick=()=>inspect(canvas.querySelector('svg.pele,svg[class*="pele-"],svg[class*="mermaid-"]') ||
    canvas.querySelector('svg'),label.textContent);
  button.after(expand);
  pre.textContent=source;
  const hit=code.querySelector('mark.match');
  if(hit) {
    const range=document.createRange();
    range.selectNodeContents(code);
    range.setEndBefore(hit);
    const start=range.toString().length-(code.textContent.length-code.textContent.trimStart().length);
    if(start>=0) pre.replaceChildren(source.slice(0,start),hit.cloneNode(true),source.slice(start+hit.textContent.length));
  }
  code.closest('pre').replaceWith(frame);
  let instance, generation=0, fallback=false;
  function dispose() { ++generation; instance?.destroy(); instance=null; }
  function failed(e) {
    label.textContent = 'Diagram unavailable';
    error.textContent = String(e.message || e).slice(0,400);
    error.hidden=false;
    canvas.hidden=true;
    pre.hidden=false;
    button.hidden=expand.hidden=true;
  }
  async function draw() {
    dispose();
    fallback=false;
    canvas.replaceChildren();
    pre.hidden=error.hidden=true;
    button.hidden=canvas.hidden=expand.hidden=false;
    expand.disabled=true;
    button.setAttribute('aria-pressed','false');
    button.textContent='Source';
    const ticket = generation;
    const id = 'mdzChart'+(++nextId);
    if (source.length>maxSourceLength) return failed(Error('Diagram exceeds the 48,000 character limit.'));
    if (select.value!=='mermaid') {
      try {
        instance=mount(canvas,source,{idPrefix:id,zoom:'auto',limit:maxSourceLength,
          outputLimit:4000000,maxEdges,sanitize:clean});
        if (instance.error) throw instance.error;
        expand.disabled=false;
        label.textContent='Pele';
        return;
      } catch(e) {
        instance?.destroy();
        instance=null;
        if (select.value==='pele' || e.code==='limit') return failed(e);
        fallback=true;
      }
    }
    label.textContent='Rendering…';
    canvas.replaceChildren();
    try {
      const api=await official();
      if (generation!==ticket) return;
      const result=await api.render(id,source,{config:{theme:getDark()?'dark':'default'}});
      if (generation!==ticket) return;
      const svg=clean(result.svg);
      if (!svg) throw Error('Missing SVG');
      canvas.replaceChildren(svg);
      expand.disabled=false;
      label.textContent=fallback?'Mermaid.js · fallback':'Mermaid.js';
    } catch(e) { if (generation===ticket) failed(e); }
  }
  button.onclick=()=>{
    const visible=pre.hidden;
    pre.hidden=!visible;
    canvas.hidden=expand.hidden=visible;
    button.setAttribute('aria-pressed',String(visible));
    button.textContent=visible?'Diagram':'Source';
    if(!visible) instance?.refresh();
  };
  if(saved) select.value=saved.engine;
  select.onchange=draw;
  draw();
  if((saved?.source??!!hit) && !button.hidden) button.click();
  return {dispose, state:()=>({engine:select.value,source:!pre.hidden && !button.hidden}), refreshTheme(){
    if(fallback || select.value==='mermaid') {
      const viewingSource = !pre.hidden && !button.hidden;
      draw();
      if(viewingSource) button.click();
    }
  }};
}
