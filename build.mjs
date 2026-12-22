import {build} from 'esbuild';
import {readFileSync,writeFileSync,existsSync,readdirSync} from 'node:fs';
const result=await build({entryPoints:['src/app.js'],bundle:true,platform:'browser',format:'iife',
  minify:true,charset:'utf8',metafile:true,write:false,target:'chrome125',legalComments:'inline'});
const js=result.outputFiles[0].text;
if(/<\/script/i.test(js)) throw Error('Script end tag in bundle');
const html=readFileSync('src/index.html','utf8').replace('/*APP*/',()=>js)
  .replace('/*STYLE*/',()=>readFileSync('src/viewer.css','utf8'));
writeFileSync('plugin/viewer.html',html);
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
writeFileSync('plugin/THIRD_PARTY_NOTICES.txt',notices);
console.log('Panel built',Buffer.byteLength(html),'bytes. Bundled packages:',packages.size);
