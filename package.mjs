import {mkdirSync,writeFileSync} from 'node:fs';
import {zipSync,unzipSync} from 'fflate';
import {targetFor} from './scripts/targets.mjs';
import {packageFiles} from './scripts/package-files.mjs';

const target=targetFor(process.argv.includes('--dev'));
const files=packageFiles(target);
// A fixed local DOS timestamp keeps release archives reproducible across time zones.
const zip=zipSync(files,{level:7,mtime:new Date(2026,11,22)});
const entries=unzipSync(zip);
for(const [name,bytes] of Object.entries(files))
  if(!bytes.equals(entries[name])) throw Error('Archive verification failed for '+name);
const path='dist/'+target.title.replaceAll(' ','-')+'-'+target.version+'.zip';
mkdirSync('dist',{recursive:true});
writeFileSync(path,zip);
console.log(path,zip.length,'bytes, verified',Object.keys(files).length,'files');
