const nav=document.querySelector('nav'), contents=document.querySelector('#contents');
let headings=[], active, frame;

function follow() {
  frame=null;
  if(!headings.length) return;
  let current=headings[0];
  const atEnd=scrollY>0 && scrollY+innerHeight>=document.documentElement.scrollHeight-1;
  for(const row of headings) {
    if(!atEnd && row.el.getBoundingClientRect().top>80) break;
    current=row;
  }
  if(current===active) return;
  active?.button.removeAttribute('aria-current');
  active=current;
  current.button.setAttribute('aria-current','location');
}
function refresh() {
  if(!frame && !nav.hidden) frame=requestAnimationFrame(follow);
}
window.addEventListener('scroll',refresh,{passive:true});
new ResizeObserver(refresh).observe(document.querySelector('article'));

export function closeMenu() {
  nav.hidden=true;
  contents.setAttribute('aria-expanded','false');
}
export function toggleMenu() {
  if(!nav.hidden) return closeMenu();
  nav.hidden=false;
  contents.setAttribute('aria-expanded','true');
  follow();
  active?.button.scrollIntoView({block:'nearest'});
}
export function clearMenu() {
  closeMenu();
  nav.replaceChildren();
  headings=[];
  active=null;
  contents.disabled=true;
}
export function makeMenu(docs,page,article,visit) {
  clearMenu();
  function add(parent,tag,title,action) {
    const el=document.createElement(tag);
    el.textContent=title;
    if(action) el.onclick=action;
    parent.append(el);
    return el;
  }
  if(docs.length>1) {
    add(nav,'strong','Documents');
    for(const e of docs) add(nav,'button',e.path,()=>visit(e.path)).setAttribute('aria-current',String(page===e.path));
  }
  const nodes=article.querySelectorAll('h1,h2,h3,h4,h5,h6');
  if(nodes.length) add(nav,'strong','On this page');
  const stack=[];
  for(const [index,el] of nodes.entries()) {
    const level=Number(el.tagName[1]);
    while(stack.length && level<=stack.at(-1).level) stack.pop();
    const parent=stack.at(-1);
    if(parent) parent.toggle.style.visibility='visible';
    const row=add(parent?.group||nav,'div','');
    row.className='outline-row';
    const group=add(parent?.group||nav,'div','');
    group.className='children';
    const toggle=add(row,'button','',()=>{
      group.hidden=!group.hidden;
      toggle.setAttribute('aria-expanded',String(!group.hidden));
    });
    toggle.setAttribute('aria-label','Toggle subsections of '+el.textContent);
    toggle.setAttribute('aria-expanded','true');
    toggle.className='fold';
    const button=add(row,'button',el.textContent,()=>visit(page,{heading:index}));
    stack.push({group,toggle,level});
    headings.push({el,button});
  }
  contents.disabled=!nav.childElementCount;
}
