const card=document.createElement('div');
card.className='footnote-card';
card.setAttribute('role','tooltip');
card.hidden=true;
document.body.append(card);
let anchor,pinned=false,timer;

export function hideFootnote() {
  clearTimeout(timer);
  anchor=null;
  pinned=false;
  card.hidden=true;
  card.textContent='';
}

function leave() {
  if(!pinned) timer=setTimeout(hideFootnote,180);
}

function show(link,text,lock) {
  clearTimeout(timer);
  if(pinned && !lock) return;
  if(pinned && anchor===link) return hideFootnote();
  anchor=link;
  pinned=lock;
  card.textContent=text;
  card.hidden=false;
  const r=link.getBoundingClientRect();
  const x=Math.min(r.left,document.documentElement.clientWidth-card.offsetWidth-12);
  const y=r.bottom+card.offsetHeight+12<innerHeight?r.bottom+7:r.top-card.offsetHeight-7;
  card.style.left=Math.max(8,x)+'px';
  card.style.top=Math.max(8,y)+'px';
}

card.onmouseenter=()=>clearTimeout(timer);
card.onmouseleave=leave;
window.addEventListener('scroll',hideFootnote,{passive:true});
window.addEventListener('resize',hideFootnote);
document.addEventListener('click',e=>{
  if(anchor && !anchor.contains(e.target) && !card.contains(e.target)) hideFootnote();
});
document.addEventListener('keydown',e=>{
  if(anchor && e.key==='Escape') {
    hideFootnote();
    e.preventDefault();
  }
});

export function bindFootnotes(body) {
  const notes=new Map();
  for(const li of body.querySelectorAll('section.footnotes li[id]')) {
    const copy=li.cloneNode(true);
    for(const ref of copy.querySelectorAll('a[href^="#footnote-ref-"]')) ref.remove();
    const text=copy.textContent.trim().replace(/\s+/g,' ');
    if(text) notes.set(li.id,text);
  }
  for(const ref of body.querySelectorAll('sup a[href^="#footnote-"]')) {
    const text=notes.get(ref.getAttribute('href').slice(1));
    if(!text) continue;
    ref.dataset.preview='true';
    ref.setAttribute('aria-description',text);
    ref.onmouseenter=ref.onfocus=()=>show(ref,text,false);
    ref.onmouseleave=ref.onblur=leave;
    ref.onclick=e=>{ e.preventDefault();show(ref,text,true); };
  }
}
