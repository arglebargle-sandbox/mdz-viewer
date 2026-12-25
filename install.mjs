// Shared by the unpacked release and development ZIPs. No npm dependencies.
import {readFileSync,realpathSync} from 'node:fs';
import {join,relative} from 'node:path';

const samePath=(a,b)=>relative(realpathSync.native(a),realpathSync.native(b))==='';
const readJSON=path=>JSON.parse(readFileSync(path,'utf8'));
const runtime=['.codex-plugin/plugin.json','.mcp.json','target.json','server.mjs','viewer.html'];

export function previewFiles(dev) {
  const folder=dev?'preview-mdz':'preview-mdz-local';
  return ['SKILL.md','agents/openai.yaml','scripts/link.mjs'].map(file=>'skills/'+folder+'/'+file);
}

export function installViewer({root,name,version,checkDesktop,run,log=console.log}) {
  if(!['mdz-viewer','mdz-viewer-dev'].includes(name)) throw Error('Unknown viewer');
  if(root.includes('#')) throw Error('Codex treats # as a Git ref. Extract the ZIP into a path without #.');
  const market=name+'-local', id=name+'@'+market;
  const folder=name==='mdz-viewer'?'plugin':'plugin-dev';
  const sources=()=>run('marketplace','list').marketplaces.filter(m=>m.name===market);
  const add=path=>run('marketplace','add',path);
  const remove=()=>run('marketplace','remove',market);
  function inspect(path) {
    const m=readJSON(join(path,'.agents/plugins/marketplace.json'));
    const p=m.plugins?.[0];
    if(m.name!==market || m.plugins.length!==1 || p.name!==name ||
       p.source?.source!=='local' || p.source.path!=='./'+folder)
      throw Error('Not a dedicated '+market+' marketplace at '+path);
    const plugin=join(path,folder);
    const metadata=readJSON(join(plugin,runtime[0]));
    if(metadata.name!==name) throw Error('Unexpected plugin at '+plugin);
    return metadata.version;
  }
  function refresh(path,expected) {
    const result=run('add',id);
    if(result.pluginId!==id || result.version!==expected) throw Error('Unexpected installed version for '+id);
    // Rollback can restore a release that predates preview links.
    const metadata=readJSON(join(path,folder,runtime[0]));
    const dev=name==='mdz-viewer-dev';
    const files=[...runtime];
    if(metadata.skills) files.push(...previewFiles(dev));
    // Check the files declared by the source being installed, including older rollback targets.
    if(dev && readJSON(join(path,folder,'target.json')).thread) files.push('thread.html');
    for(const file of files) {
      if(!readFileSync(join(path,folder,file)).equals(readFileSync(join(result.installedPath,file))))
        throw Error('Installed copy differs from the package: '+file);
    }
    return result.installedPath;
  }

  if(inspect(root)!==version) throw Error('Package version mismatch');
  const matches=sources();
  if(matches.length>1) throw Error('Multiple marketplaces named '+market);
  const previous=matches[0]?.root;
  const moving=previous && !samePath(previous,root);
  let installed;
  if(previous) {
    // Never replace a Git source or a marketplace shared with other plugins.
    const {installed:current,available}=run('list','-m',market,'--available');
    const entries=[...current,...available];
    if(entries.length!==1 || entries[0].pluginId!==id || entries[0].marketplaceSource?.sourceType!=='local' ||
       !samePath(entries[0].marketplaceSource.source,previous))
      throw Error('Cannot safely update '+market+'. Check codex plugin list -m '+market+' --available --json');
    installed=current[0];
    if(installed?.enabled===false) throw Error(id+' is disabled. Enable it before updating.');
    if(moving) {
      const oldVersion=inspect(previous);
      if(installed && oldVersion!==installed.version)
        throw Error('The previous package no longer matches the installed version. Restore it before switching folders.');
    }
    checkDesktop();
  }

  // Codex keeps the plugin installed while the local marketplace changes roots.
  // Only remove a registration we identified above. Never delete a user's folder.
  if(moving) {
    log('Switching '+market+' from '+previous+' to '+root);
    remove();
  }
  let attempted=false;
  try {
    if(!previous || moving) {
      const result=add(root);
      if(result.marketplaceName!==market || !samePath(result.installedRoot,root))
        throw Error('Unexpected marketplace after registration');
    }
    attempted=true;
    return refresh(root,version);
  } catch(error) {
    if(!moving) throw error;
    try {
      const now=sources();
      if(now.length) {
        if(now.length!==1 || !samePath(now[0].root,root)) throw Error('Marketplace changed during installation');
        remove();
      }
      add(previous);
      if(attempted && installed) refresh(previous,installed.version);
    } catch(recovery) {
      throw Error(error.message+'\nRecovery failed: '+recovery.message+'\nPrevious folder: '+previous+
        '\nCheck codex plugin marketplace list and retry --install after quitting Desktop.');
    }
    throw Error(error.message+'\nRestored the previous marketplace at '+previous);
  }
}
