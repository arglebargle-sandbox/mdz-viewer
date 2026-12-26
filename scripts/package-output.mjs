import {createHash} from 'node:crypto';
import {constants,copyFileSync,lstatSync,mkdirSync,mkdtempSync,readFileSync,renameSync,
  rmSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';

const digest=bytes=>createHash('sha256').update(bytes).digest('hex');

export function writePackage({dev,version},zip,replace=false) {
  // Accept release numbers and prerelease identifiers only. Neither Git nor the
  // caller's working branch determines whether a ZIP is protected.
  const match=typeof version==='string' && /^(?:0|[1-9]\d*)(?:\.(?:0|[1-9]\d*)){2}(-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/.exec(version);
  if(!match) throw Error('Invalid package version');
  const channel=dev?'dev':match[1]?'candidates':'releases';
  if(replace && channel==='releases') throw Error('--replace cannot be used for stable releases');
  const dir=join('dist',channel);
  const path=join(dir,(dev?'MDZ-Viewer-Dev-':'MDZ-Viewer-')+version+'.zip');
  const sha256=digest(zip);
  mkdirSync(dir,{recursive:true});

  // Stage in the same directory so an explicit replacement can use a rename.
  // The first writer wins even if two processes start with an empty directory.
  const tmp=mkdtempSync(join(dir,'.package-'));
  const staged=join(tmp,'archive.zip');
  try {
    writeFileSync(staged,zip,{flag:'wx'});
    try {
      copyFileSync(staged,path,constants.COPYFILE_EXCL);
      return {path,sha256,status:'Created'};
    } catch(error) {
      if(error.code!=='EEXIST') throw error;
    }
    if(!lstatSync(path).isFile()) throw Error('Expected a regular ZIP file at '+path);
    const existing=digest(readFileSync(path));
    if(existing===sha256) return {path,sha256,status:'Unchanged'};
    if(!replace) {
      const hint=channel==='releases'?'Choose a new stable version.':
        'Bump the version or explicitly pass --replace to replace this build.';
      throw Error('Refusing to overwrite '+path+'\nExisting SHA-256 '+existing+'\nNew SHA-256 '+sha256+'\n'+hint);
    }
    renameSync(staged,path);
    return {path,sha256,status:'Replaced'};
  } finally {
    rmSync(tmp,{recursive:true,force:true});
  }
}
