import {parsePage} from './markdown.js';
import {anchorIndex,imagePath} from './pages.js';

const pageLimit=2*1048576;
const maxLinks=20000,maxIssues=200;

// Check links on inert pages using the reader's parser and both of its resolvers.
// Never insert a parsed page, expand embeds, or fetch a link during inspection.
export async function validateArchive({archive,entries,docs,lookup},signal,progress) {
  const files=new Map(entries.map(e=>[e.path,e]));
  const anchors=new Map(),pending=[],issues=[];
  let errors=0,warnings=0,checked=0,links=0,incomplete=false;
  function report(level,message,source,target) {
    if(level==='Error') errors++;
    else warnings++;
    if(issues.length<maxIssues)
      issues.push({level,message:message.slice(0,1024),source,target:target?.slice(0,512)});
  }
  // The core's optional image scan uses a different Markdown parser.
  const result=await archive.validate({checkImages:false});
  signal.throwIfAborted();
  for(const message of result.errors) report('Error',message);
  for(const message of result.warnings) report('Warning',message);

  function check(source,el) {
    const wiki=el.dataset.wiki!==undefined;
    const image=el.tagName==='IMG';
    const target=wiki?el.dataset.wiki:el.getAttribute(image?'src':'href');
    const problem=(msg,level='Error')=>report(level,msg,source,target);
    let entry,fragment;
    if(wiki) {
      const [name,...rest]=target.split('#');
      const doc=lookup(source,name.trim());
      if(!doc) return problem(doc===null?'Ambiguous wiki link':'Missing wiki page');
      entry=doc.path;
      fragment=rest.join('#').trim();
      if(el.dataset.embed && entry===source) return problem('Circular embed');
    } else {
      if(/^https?:\/\//i.test(target)) {
        if(image) report('Warning','Remote image blocked by viewer',source);
        return;
      }
      let resolved;
      try { resolved=archive.resolveLink(source,target,undefined,{use:image?'embed':'navigate'}); }
      catch { return problem('Invalid archive reference'); }
      if(resolved.kind!=='internal') {
        if(resolved.reason==='not-found') return problem(image?'Missing image':'Missing link target');
        return problem('Reference unavailable in this viewer','Warning');
      }
      entry=resolved.entry;
      if(image) {
        if(!imagePath(entry)) problem('Unsupported image type','Warning');
        return;
      }
      fragment=resolved.fragment;
    }
    const file=files.get(entry);
    if(!file?.isMarkdown) return problem('Link target is not a Markdown page','Warning');
    if(file.byteSize>pageLimit) return problem('Target exceeds the 2 MiB page limit');
    if(fragment) pending.push({source,target,entry,fragment,section:!!el.dataset.embed});
  }

  let lastYield=performance.now();
  for(const doc of docs) {
    signal.throwIfAborted();
    const path=doc.path;
    if(doc.byteSize>pageLimit) {
      report('Warning','Page exceeds 2 MiB and was skipped',path);
      continue;
    }
    let body;
    try {
      const text=await archive.readText(path);
      signal.throwIfAborted();
      body=parsePage(text);
    } catch {
      signal.throwIfAborted();
      report('Error','Could not read or parse page',path);
      continue;
    }
    anchors.set(path,anchorIndex(body));
    for(const el of body.querySelectorAll('a[href],img[src],[data-wiki]')) {
      if(links===maxLinks) { incomplete=true; break; }
      links++;
      check(path,el);
    }
    if(incomplete) break;
    checked++;
    if(performance.now()-lastYield>25) {
      progress(checked);
      await new Promise(resolve=>setTimeout(resolve,0));
      lastYield=performance.now();
    }
  }
  // Resolve forward references after scanning each page once.
  signal.throwIfAborted();
  for(const {source,target,entry,fragment,section} of pending) {
    const has=anchors.get(entry);
    if(has && !has(fragment,section)) report('Error','Missing section or anchor',source,target);
  }
  if(incomplete) report('Warning','Scan stopped at 20,000 references.');
  return {errors,warnings,issues,checked};
}
