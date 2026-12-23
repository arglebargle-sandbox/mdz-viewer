const $=id=>document.getElementById(id);
const dialog=$('inspect'), stage=$('stage'), reset=$('reset');
let scale=1, x=0, y=0, drag, media, origin;

function paint() {
  const maxX=Math.max(0,(media.offsetWidth*scale-stage.clientWidth)/2+16);
  const maxY=Math.max(0,(media.offsetHeight*scale-stage.clientHeight)/2+16);
  x=Math.min(maxX,Math.max(-maxX,x));
  y=Math.min(maxY,Math.max(-maxY,y));
  media.style.transform='translate('+x+'px,'+y+'px) scale('+scale+')';
  reset.textContent=scale===1?'Fit':Math.round(scale*100)+'%';
  $('out').disabled=scale<=0.25;
  $('in').disabled=scale>=12;
}
function zoom(factor,dx=0,dy=0) {
  const next=Math.max(0.25,Math.min(12,scale*factor));
  x=dx+(x-dx)*next/scale;
  y=dy+(y-dy)*next/scale;
  scale=next;
  paint();
}
function fit() {
  x=y=0;
  scale=1;
  if(media) paint();
}
export function dismiss() {
  if(!dialog.open) return;
  dialog.close();
  stage.replaceChildren();
  media=drag=null;
  origin?.focus({preventScroll:true});
  origin=null;
}

export function inspect(source,title) {
  if(!source) return;
  origin=document.activeElement;
  const table=source.matches('table');
  $('caption').textContent=title;
  for(const id of ['in','out','reset']) $(id).hidden=table;
  stage.className=table?'sheet':'canvas magnify';
  const copy=source.cloneNode(true);
  if(table) {
    // An inert copy avoids moving the original table or activating copied links.
    for(const el of copy.querySelectorAll('[href],[tabindex],button')) {
      el.removeAttribute('href');
      el.removeAttribute('tabindex');
      if(el.matches('button')) el.remove();
    }
  } else {
    media=copy;
    copy.removeAttribute('tabindex');
    copy.removeAttribute('role');
    copy.removeAttribute('style');
    if(copy.matches('img')) copy.loading='eager';
    else {
      const box=source.viewBox?.baseVal;
      if(!box?.width) copy.setAttribute('viewBox','0 0 '+source.clientWidth+' '+source.clientHeight);
      copy.setAttribute('preserveAspectRatio','xMidYMid meet');
      // Keep the SVG's own typography and color variables, but size it to the panel.
      copy.style.cssText=source.style.cssText;
      for(const key of ['height','width','max-height','max-width','transform']) copy.style.removeProperty(key);
      copy.removeAttribute('width');
      copy.removeAttribute('height');
    }
  }
  stage.replaceChildren(copy);
  dialog.showModal();
  stage.focus({preventScroll:true});
  stage.scrollTo(0,0);
  fit();
}
$('done').onclick=dismiss;
dialog.oncancel=e=>{e.preventDefault();dismiss();};
$('in').onclick=()=>zoom(1.25);
$('out').onclick=()=>zoom(0.8);
reset.onclick=fit;
stage.ondblclick=()=>{if(media) scale===1?zoom(2):fit();};
stage.addEventListener('wheel',e=>{
  if(!media) return;
  e.preventDefault();
  const r=stage.getBoundingClientRect();
  zoom(e.deltaY>0?0.88:1/0.88,e.clientX-r.x-r.width/2,e.clientY-r.y-r.height/2);
},{passive:false});
stage.onpointerdown=e=>{
  if(!media||e.button!==0||drag) return;
  stage.setPointerCapture(e.pointerId);
  drag={id:e.pointerId,x:e.clientX-x,y:e.clientY-y};
};
stage.onpointermove=e=>{
  if(drag?.id!==e.pointerId) return;
  x=e.clientX-drag.x;
  y=e.clientY-drag.y;
  paint();
};
stage.onlostpointercapture=()=>{drag=null;};
new ResizeObserver(()=>{if(media && dialog.open) paint();}).observe(stage);
dialog.onkeydown=e=>{
  if(!media || e.altKey || e.ctrlKey || e.metaKey) return;
  switch(e.key) {
    case '+': case '=': zoom(1.25); break;
    case '-': zoom(0.8); break;
    case '0': fit(); break;
    case 'ArrowLeft': x+=48; break;
    case 'ArrowRight': x-=48; break;
    case 'ArrowUp': y+=48; break;
    case 'ArrowDown': y-=48; break;
    default: return;
  }
  e.preventDefault();
  paint();
};

function button(label,action) {
  const b=document.createElement('button');
  b.textContent=label;
  b.onclick=action;
  return b;
}

async function copyCode(pre,button) {
  const text=pre.textContent;
  try {
    if(document.featurePolicy?.allowsFeature('clipboard-write')===false) throw Error('Clipboard unavailable');
    await navigator.clipboard.writeText(text);
    button.textContent='Copied';
  } catch {
    // Sandboxed panels can deny the async API. Keep a manual selection if needed.
    const range=document.createRange(), selection=window.getSelection();
    range.selectNodeContents(pre);
    selection.removeAllRanges();
    selection.addRange(range);
    let copied=false;
    try { copied=document.execCommand('copy'); } catch {}
    if(copied) selection.removeAllRanges();
    button.textContent=copied?'Copied':'Press Ctrl+C';
  }
  setTimeout(()=>{button.textContent='Copy';},2400);
}

export function enhance(article) {
  for(const img of article.querySelectorAll('img')) {
    const link=img.closest('a[href]');
    if(link) {
      link.after(button('Enlarge image',()=>inspect(img,img.alt||'Image')));
      continue;
    }
    img.tabIndex=0;
    img.setAttribute('role','button');
    img.setAttribute('aria-label','Enlarge '+(img.alt||'image'));
    img.title='Enlarge image';
    img.onclick=()=>inspect(img,img.alt||'Image');
    img.onkeydown=e=>{
      if(e.key==='Enter' || e.key===' ') { e.preventDefault();img.click(); }
    };
  }
  for(const table of article.querySelectorAll('table')) {
    const toolbar=document.createElement('div');
    toolbar.className='table-tools';
    toolbar.append(button('Expand table',()=>inspect(table,table.caption?.textContent||'Table')));
    table.before(toolbar);
  }
  for(const pre of article.querySelectorAll('pre')) {
    if(pre.closest('figure.diagram')) continue;
    const box=document.createElement('div'), bar=document.createElement('div');
    box.className='codebox';
    bar.className='bar';
    const lang=document.createElement('span');
    lang.textContent=pre.querySelector('code')?.className.match(/language-([\w+.-]+)/)?.[1]||'Code';
    const copy=button('Copy',()=>copyCode(pre,copy));
    const wrap=button('Wrap',()=>wrap.setAttribute('aria-pressed',String(pre.classList.toggle('wrap'))));
    const collapse=button('Collapse',()=>{
      pre.hidden=!pre.hidden;
      collapse.textContent=pre.hidden?'Expand':'Collapse';
      collapse.setAttribute('aria-expanded',String(!pre.hidden));
      wrap.disabled=copy.disabled=pre.hidden;
    });
    wrap.setAttribute('aria-pressed','false');
    collapse.setAttribute('aria-expanded','true');
    bar.append(lang,copy,wrap,collapse);
    pre.before(box);
    box.append(bar,pre);
  }
}
