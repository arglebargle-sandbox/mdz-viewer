import {readFileSync} from 'node:fs';
import {join} from 'node:path';

export const json=file=>JSON.parse(readFileSync(file,'utf8'));
export function targetFor(dev) {
  const target=json(dev?'dev/target.json':'plugin/target.json');
  const version=dev?target.version:json('package.json').version;
  if(!dev) {
    const lock=json('package-lock.json');
    if(lock.version!==version || lock.packages[''].version!==version)
      throw Error('Version mismatch between package.json and package-lock.json');
  }
  const root=dev?'dist/dev':'.';
  const folder=dev?'plugin-dev':'plugin';
  return {...target,dev,version,root,folder,dir:join(root,folder),marketplace:target.name+'-local'};
}

export function verifyRelease(html,inputs) {
  const lock=json('package-lock.json').packages;
  for(const file of inputs) {
    if(file.startsWith('src/') || file==='<define:__MDZ_TARGET__>') continue;
    const dir=file.match(/^node_modules\/(?:@[^/]+\/)?[^/]+/)?.[0];
    if(!dir || !lock[dir] || lock[dir].dev)
      throw Error('Non-runtime module in release: '+file);
  }
  if(/mdz_dev_|mdz-diagnostics|webmcp-status|registerTool\b|modelContext\b|sourceMappingURL=|\.mdzdev\b|mdz-viewer-dev/i.test(html))
    throw Error('Development instrumentation or source map in release');
}
