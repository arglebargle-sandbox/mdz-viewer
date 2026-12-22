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

export function diagram(code, getDark) {
  const source = code.textContent.trim();
  const frame = document.createElement('figure');
  frame.className = 'diagram';
  frame.innerHTML = '<div class="bar"><span></span><select aria-label="Diagram renderer"><option value="auto">Auto</option><option value="pele">Pele</option><option value="mermaid">Mermaid.js</option></select><button aria-pressed="false">Source</button></div><div class="canvas"></div><div class="error" hidden></div><pre hidden></pre>';
  const [label, select, button, canvas, error, pre] = ['span','select','button','.canvas','.error','pre'].map(s=>frame.querySelector(s));
  pre.textContent = source;
  code.closest('pre').replaceWith(frame);
  let instance, generation=0, fallback=false;
  function dispose() { ++generation; instance?.destroy(); instance=null; }
  function failed(e) {
    label.textContent = 'Diagram unavailable';
    error.textContent = String(e.message || e).slice(0,400);
    error.hidden=false;
    canvas.hidden=true;
    pre.hidden=false;
    button.hidden=true;
  }
  async function draw() {
    dispose();
    fallback=false;
    canvas.replaceChildren();
    pre.hidden=error.hidden=true;
    button.hidden=canvas.hidden=false;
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
      label.textContent=fallback?'Mermaid.js · fallback':'Mermaid.js';
    } catch(e) { if (generation===ticket) failed(e); }
  }
  button.onclick=()=>{
    const visible=pre.hidden;
    pre.hidden=!visible;
    canvas.hidden=visible;
    button.setAttribute('aria-pressed',String(visible));
    button.textContent=visible?'Diagram':'Source';
    if(!visible) instance?.refresh();
  };
  select.onchange=draw;
  draw();
  return {dispose, refreshTheme(){
    if(fallback || select.value==='mermaid') {
      const viewingSource = !pre.hidden && !button.hidden;
      draw();
      if(viewingSource) button.click();
    }
  }};
}
