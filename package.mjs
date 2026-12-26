import {writePackage} from './scripts/package-output.mjs';
import {zipSync,unzipSync} from 'fflate';
import {targetFor} from './scripts/targets.mjs';
import {packageFiles} from './scripts/package-files.mjs';

const args=process.argv.slice(2);
if(args.some(arg=>!['--dev','--replace'].includes(arg)))
  throw Error('Usage: node package.mjs [--dev] [--replace]');
const target=targetFor(args.includes('--dev'));
const files=packageFiles(target);
// A fixed local DOS timestamp keeps release archives reproducible across time zones.
const zip=zipSync(files,{level:7,mtime:new Date(2026,11,22)});
const entries=unzipSync(zip);
for(const [name,bytes] of Object.entries(files))
  if(!bytes.equals(entries[name])) throw Error('Archive verification failed for '+name);
const {path,status,sha256}=writePackage(target,zip,args.includes('--replace'));
console.log(status,path,zip.length,'bytes, verified',Object.keys(files).length,'files');
console.log('SHA-256',sha256);
