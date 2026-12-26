import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {fixture} from './fixtures.mjs';
import {verifyRelease} from './targets.mjs';
import {previewFiles} from '../install.mjs';

// Explicit paths only. Never zip working copies of archives, test output or dev sources.
export function packageFiles(target) {
  const {root,folder,extension,dev}=target;
  const paths=['.agents/plugins/marketplace.json','README.md','check.mjs','install.mjs',
    ...['.codex-plugin/plugin.json','.mcp.json','target.json','server.mjs','viewer.html','THIRD_PARTY_NOTICES.txt']
      .map(path=>folder+'/'+path)];
  paths.push(...previewFiles(dev).map(file=>folder+'/'+file));
  if(dev) paths.push('mdz-viewer-dev.js.map',folder+'/file-params.mjs',folder+'/thread.html');
  else paths.push('ROADMAP.md');
  const files=Object.fromEntries(paths.map(path=>[path,readFileSync(join(root,path))]));
  const manifest=JSON.parse(files[folder+'/.codex-plugin/plugin.json']);
  if(manifest.name!==target.name || manifest.version!==target.version)
    throw Error('Plugin manifest does not match build target. Rebuild before packaging.');
  for(const base of ['Inside-MDZ','Orbit-Notes','routing-test']) files[base+extension]=fixture(base+'.mdz');
  if(!dev) {
    for(const path of paths.filter(path=>path.startsWith(folder+'/') && !path.endsWith('.txt')))
      verifyRelease(files[path].toString('utf8'),[]);
  }
  return files;
}
