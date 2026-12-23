import {build} from 'esbuild';
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {targetFor,verifyRelease,json} from './scripts/targets.mjs';

const args=process.argv.slice(2);
if(args.some(arg=>!['--dev','--minify'].includes(arg))) throw Error('Use --dev and optionally --minify');
const dev=args.includes('--dev');
const target=targetFor(dev);
const {dir,name,version,extension}=target;
if(dev) {
  const {prepareDevelopment}=await import('./scripts/development.mjs');
  prepareDevelopment(target);
}
const manifest=json(join(dir,'.codex-plugin/plugin.json'));
if(manifest.name!==name || manifest.version!==version) throw Error('Plugin manifest does not match build target');
const result=await build({entryPoints:[dev?'dev/entry.js':'src/app.js'],bundle:true,platform:'browser',format:'iife',
  outfile:name+'.js',
  define:{__MDZ_TARGET__:JSON.stringify({name,version,extension})},
  minify:!dev || args.includes('--minify'),charset:'utf8',metafile:true,write:false,target:'chrome125',
  legalComments:'inline',sourcemap:dev?'external':false});
let js=result.outputFiles.find(file=>file.path.endsWith('.js')).text;
if(dev) {
  // Keep the map beside the sample. Desktop only needs the HTML over MCP.
  const map=JSON.parse(result.outputFiles.find(file=>file.path.endsWith('.map')).text);
  map.sourcesContent=map.sourcesContent.map((content,i)=>map.sources[i].startsWith('node_modules/')?null:content);
  writeFileSync(join(target.root,'mdz-viewer-dev.js.map'),JSON.stringify(map));
  js+='\n//# sourceURL=mdz-viewer-dev.js\n';
}
if(/<\/script/i.test(js)) throw Error('Script end tag in bundle');
// Keep the browser's font requests entirely inside the MCP resource.
const mathCss=readFileSync('node_modules/katex/dist/katex.min.css','utf8')
  .replace(/src:url\(fonts\/([\w-]+\.woff2)\)[^}]+/g,(_,font)=>
    'src:url(data:font/woff2;base64,'+readFileSync('node_modules/katex/dist/fonts/'+font).toString('base64')+') format("woff2")');
if(/url\((?!data:)/.test(mathCss)) throw Error('External URL in KaTeX stylesheet');
let css=mathCss+'\n'+readFileSync('src/viewer.css','utf8');
if(dev) css+='\n'+readFileSync('dev/style.css','utf8');
const html=readFileSync('src/index.html','utf8').replace('<title>MDZ Viewer</title>','<title>'+target.title+'</title>')
  .replace('/*STYLE*/',()=>css).replace('/*APP*/',()=>js);
if(!dev) verifyRelease(html,Object.keys(result.metafile.inputs));
writeFileSync(join(dir,'viewer.html'),html);
const packages=new Set(Object.keys(result.metafile.inputs).map(i=>i.match(/^node_modules\/(?:@[^/]+\/)?[^/]+/)?.[0]).filter(Boolean));
let notices='';
for(const dir of [...packages].sort()){
  const pkg=JSON.parse(readFileSync(dir+'/package.json'));
  notices+='\n\n'+pkg.name+' '+pkg.version+' ('+pkg.license+')\n';
  const license=readdirSync(dir).filter(f=>/^(license|notice|third.party.notices)([.-]|$)/i.test(f)&&!f.endsWith('.js') && !f.endsWith('.map'));
  for(const file of license) notices+=readFileSync(dir+'/'+file,'utf8')+'\n';
  if(!license.length) {
    const extra={'@mdzip/renderer':'node_modules/@mdzip/core-js/LICENSE','marked-footnote':'licenses/marked-footnote.txt'};
    notices+=readFileSync(extra[pkg.name],'utf8')+'\n';
  }
}
writeFileSync(join(target.dir,'THIRD_PARTY_NOTICES.txt'),notices);
console.log(target.title,'built',Buffer.byteLength(html),'bytes. Bundled packages:',packages.size);
