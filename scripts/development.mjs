import {copyFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fixture} from './fixtures.mjs';
import {previewFiles} from '../install.mjs';
import {json} from './targets.mjs';

// Feed the same reviewed origin to MCP metadata, the HTML policy and the download check.
export function libraryDomains(origin) {
  if(!origin) return [];
  if(!/^https:\/\/[a-z0-9.-]+(:[0-9]+)?$/.test(origin) || !URL.canParse(origin) || new URL(origin).origin!==origin)
    throw Error('MDZ_LIBRARY_ORIGIN must be one exact HTTPS origin without a path');
  return [origin];
}

export function prepareDevelopment(target) {
  const {root,dir,folder,title,name,version,marketplace,extension}=target;
  const config=json('dev/target.json');
  config.thread.connectDomains=libraryDomains(process.env.MDZ_LIBRARY_ORIGIN);
  function save(path,value) {
    mkdirSync(dirname(path),{recursive:true});
    writeFileSync(path,JSON.stringify(value,null,2)+'\n');
  }
  save(join(root,'.agents/plugins/marketplace.json'),{
    name:marketplace,interface:{displayName:title+' Local'},
    plugins:[{name,source:{source:'local',path:'./'+folder},
      policy:{installation:'AVAILABLE',authentication:'ON_INSTALL'},category:'Developer Tools'}]
  });
  save(join(dir,'.codex-plugin/plugin.json'),{
    name,version,description:'Test MDZip file handling and open archives in a development thread tab.',
    skills:'./skills/',mcpServers:'./.mcp.json',interface:{displayName:title,shortDescription:'Test .mdzdev files or choose an archive in a thread',
      category:'Developer Tools',capabilities:['Interactive','Read']}
  });
  save(join(dir,'.mcp.json'),{mcpServers:{
    [name]:{command:'bun',args:['./server.mjs'],cwd:'.'},
    'mdz-file-params':{command:'bun',args:['./file-params.mjs'],cwd:'.'}
  }});
  copyFileSync('dev/file-params.mjs',join(dir,'file-params.mjs'));
  for(const file of previewFiles(true)) {
    mkdirSync(dirname(join(dir,file)),{recursive:true});
    const source=file.endsWith('/link.mjs')?'plugin/skills/preview-mdz-local/scripts/link.mjs':join('dev',file);
    copyFileSync(source,join(dir,file));
  }
  save(join(dir,'target.json'),config);
  copyFileSync('plugin/server.mjs',join(dir,'server.mjs'));
  copyFileSync('check.mjs',join(root,'check.mjs'));
  copyFileSync('install.mjs',join(root,'install.mjs'));
  copyFileSync('dev/webmcp/README.md',join(root,'README.md'));
  for(const base of ['Inside-MDZ','Orbit-Notes','routing-test'])
    writeFileSync(join(root,base+extension),fixture(base+'.mdz'));
}
