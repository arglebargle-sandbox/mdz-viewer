export function diagnostics(signal) {
  const box=document.createElement('details');
  box.id='mdz-diagnostics';
  box.innerHTML='<summary>DEV · <span>Checking WebMCP</span></summary><output></output>';
  document.querySelector('header').after(box);
  const badge=box.querySelector('span'), output=box.querySelector('output');
  let lastShortcut='none', calls=0;
  const keys=new Set(['/','o','Escape','ArrowLeft','ArrowRight','0','+','-']);
  document.addEventListener('keydown',e=>{
    if(!e.isTrusted || !keys.has(e.key) || e.ctrlKey || e.metaKey ||
      e.target.closest('input,select,textarea,[contenteditable]')) return;
    lastShortcut=(e.altKey?'Alt+':'')+e.key;
  },{signal});
  function state() {
    const $=s=>document.querySelector(s);
    const modal=$('#inspect').open;
    const ready=!$('#find').disabled && $('#status').hidden;
    return {
      ready,page:ready?$('#name').textContent.slice(0,256):null,
      y:Math.round(scrollY),back:!$('#back').disabled,forward:!$('#forward').disabled,
      searchOpen:!$('#search').hidden,searchFocus:document.activeElement===$('#query'),
      matches:document.querySelectorAll('#results button:not(.more)').length,
      more:!!$('#results .more'),highlighted:!!$('article mark.match'),
      inspection:modal,zoom:modal && !$('#reset').hidden?$('#reset').textContent:null,
      images:document.querySelectorAll('article img[role=button]').length,
      diagrams:document.querySelectorAll('article figure.diagram').length,
      clipboardWritePolicy:document.featurePolicy?.allowsFeature('clipboard-write')??null,
      filePicker:typeof window.openai?.selectFiles==='function',
      fileDownloadUrl:typeof window.openai?.getFileDownloadUrl==='function',
      lastShortcut
    };
  }
  function refresh() {
    if(!box.open) return;
    const s=state();
    output.textContent='Scroll '+s.y+' px · Search focus '+(s.searchFocus?'yes':'no')+
      ' · Clipboard policy '+(s.clipboardWritePolicy===null?'unknown':s.clipboardWritePolicy?'allowed':'blocked')+
      ' · Last shortcut '+lastShortcut+' · Tool calls '+calls+
      ' · Library picker '+(s.filePicker?'available':'unavailable')+
      ' · File URL helper '+(s.fileDownloadUrl?'available':'unavailable');
  }
  box.ontoggle=refresh;
  const timer=setInterval(refresh,350);
  signal.addEventListener('abort',()=>{clearInterval(timer);box.remove();},{once:true});
  return {state,report:text=>{badge.textContent=text;},called:()=>{calls++;refresh();}};
}
