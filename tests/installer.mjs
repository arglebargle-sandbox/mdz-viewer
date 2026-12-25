import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {installViewer,previewFiles} from '../install.mjs';

// Exercise both packages without using the developer's Codex profile.
const tmp=mkdtempSync(join('dist','mdz-install-'));
try {
  for(const dev of [false,true]) {
    const name=dev?'mdz-viewer-dev':'mdz-viewer', market=name+'-local', id=name+'@'+market;
    const folder=dev?'plugin-dev':'plugin';
    const before=join(tmp,name+' old'), root=join(tmp,name+' new');
    const version='1.0.1';
    function fixture(base,v) {
      const plugin=join(base,folder);
      mkdirSync(join(base,'.agents/plugins'),{recursive:true});
      mkdirSync(join(plugin,'.codex-plugin'),{recursive:true});
      writeFileSync(join(base,'.agents/plugins/marketplace.json'),JSON.stringify({
        name:market,plugins:[{name,source:{source:'local',path:'./'+folder}}]
      }));
      const skills=v===version?'./skills/':undefined;
      writeFileSync(join(plugin,'.codex-plugin/plugin.json'),JSON.stringify({name,version:v,skills}));
      if(skills) for(const file of previewFiles(dev)) {
        mkdirSync(dirname(join(plugin,file)),{recursive:true});
        writeFileSync(join(plugin,file),v);
      }
      const thread=dev && v===version?{tool:'mdz_dev_thread'}:undefined;
      writeFileSync(join(plugin,'target.json'),JSON.stringify({version:v,thread}));
      if(thread) writeFileSync(join(plugin,'thread.html'),v);
      for(const file of ['.mcp.json','server.mjs','viewer.html']) writeFileSync(join(plugin,file),v);
    }
    fixture(before,'1.0.0');
    fixture(root,version);
    const corrupt=join(tmp,name+' corrupt');
    fixture(corrupt,version);
    writeFileSync(join(corrupt,folder,previewFiles(dev).find(f=>f.endsWith('link.mjs'))),'stale helper');
    const staleTab=join(tmp,name+' stale tab');
    if(dev) {
      fixture(staleTab,version);
      writeFileSync(join(staleTab,folder,'thread.html'),'old page');
    }
    for(const mode of [...(dev?['wrong-thread']:[]),'fresh','repeat','upgrade','uninstalled','running','disabled','git','shared','register','refresh','wrong-cache','wrong-helper']) {
      let registered=mode==='fresh'?null:mode==='repeat'?root:before;
      let cached=mode==='uninstalled'?null:registered;
      const changes=[];
      const run=(command,arg,value)=>{
        if(command==='marketplace' && arg==='list')
          return {marketplaces:[{name:'unrelated',root:tmp},...(registered?[{name:market,root:registered}]:[])]};
        if(command==='list') {
          assert.equal(arg,'-m');
          assert.equal(value,market);
          const viewer={pluginId:id,version:cached===root?version:'1.0.0',enabled:mode!=='disabled',
            marketplaceSource:{sourceType:mode==='git'?'git':'local',source:registered}};
          return {installed:cached?[viewer]:[],available:!cached||mode==='shared'?[viewer]:[]};
        }
        changes.push(command+' '+arg);
        if(command==='marketplace') {
          if(arg==='remove') { assert.equal(value,market); registered=null; return {}; }
          assert.equal(arg,'add');
          assert.equal(registered,null);
          if(mode==='register' && value===root) throw Error('registration failed');
          registered=value;
          return {marketplaceName:market,installedRoot:value};
        }
        assert.equal(command,'add');
        assert.equal(arg,id);
        if(mode==='refresh' && registered===root) throw Error('refresh failed');
        cached=registered;
        const stale={'wrong-cache':before,'wrong-helper':corrupt,'wrong-thread':staleTab};
        const installed=cached===root ? stale[mode] ?? cached : cached;
        return {pluginId:id,version:cached===root?version:'1.0.0',installedPath:join(installed,folder)};
      };
      const checkDesktop=()=>{if(mode==='running') throw Error('Desktop is running');};
      const execute=()=>installViewer({root,name,version,run,checkDesktop,log:()=>{}});
      if(['running','disabled','git','shared'].includes(mode)) {
        assert.throws(execute,/running|disabled|safely update/);
        assert.deepEqual(changes,[]);
      } else if(['register','refresh','wrong-cache','wrong-helper','wrong-thread'].includes(mode)) {
        assert.throws(execute,/Restored the previous marketplace/);
        assert.equal(registered,before);
        assert.equal(cached,before);
      } else {
        assert.equal(execute(),join(root,folder));
        assert.equal(registered,root);
        assert.equal(cached,root);
        if(mode==='repeat') assert.deepEqual(changes,['add '+id]);
      }
    }
    console.log('PASS ',name,'install, repeat, upgrade, guard checks and rollback');
  }
} finally {
  rmSync(tmp,{recursive:true,force:true});
}
