import {closeSync, fstatSync, lstatSync, openSync, readSync, realpathSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {win32} from 'node:path';
import {parseArgs} from 'node:util';

// Accept drive paths only. Avoid UNC/device lookups and ambiguous URL decoding.
function drivePath(path) {
  if(!/^[A-Za-z]:[\\/]/.test(path) || /[\x00-\x1f<>:"|?*#]|%[\da-f]{2}|&(?:#?\w+);/i.test(path.slice(2)))
    throw Error('Use an absolute Windows drive path without URL fragments or encoded characters.');
  const parts=path.slice(3).split(/[\\/]/);
  if(parts.some(s=>/[. ]$/.test(s) || /^(?:con|prn|aux|nul|com\d|lpt\d)(?:\.|$)/i.test(s)))
    throw Error('Use a normal Windows path without relative segments or device names.');
  return win32.normalize(path);
}

function checkFile(path,expected) {
  if(!lstatSync(path).isFile()) throw Error('Expected a regular file.');
  const fd=openSync(path,'r');
  try {
    const stat=fstatSync(fd);
    if(!stat.isFile()) throw Error('Expected a regular file.');
    if(stat.size>24*1048576) throw Error('Maximum archive size is 24 MiB.');
    const head=Buffer.alloc(4);
    if(readSync(fd,head)!==4 || head.readUInt32LE()!==0x04034b50)
      throw Error('Missing MDZ ZIP signature.');
    if(expected) {
      const hash=createHash('sha256').update(head), chunk=Buffer.alloc(65536);
      let count;
      while((count=readSync(fd,chunk))) hash.update(chunk.subarray(0,count));
      if(hash.digest('hex')!==expected.toLowerCase()) throw Error('Archive SHA-256 mismatch.');
    }
    // Catch interrupted transfers without decompressing anything. A ZIP comment can be 65535 bytes.
    const tail=Buffer.alloc(Math.min(stat.size,22+65535));
    if(readSync(fd,tail,0,tail.length,stat.size-tail.length)===tail.length) {
      for(let i=tail.length-22;i>=0;i--)
        if(tail.readUInt32LE(i)===0x06054b50 && i+22+tail.readUInt16LE(i+20)===tail.length) return;
    }
    throw Error('Incomplete ZIP archive.');
  } finally { closeSync(fd); }
}

function link() {
  if(process.platform!=='win32') throw Error('Run this on the Windows machine hosting Desktop.');
  const {values:{within,sha256},positionals}=parseArgs({
    allowPositionals:true,options:{within:{type:'string'},sha256:{type:'string'}}
  });
  if(positionals.length!==1) throw Error('Supply one .mdz file.');
  if(sha256!==undefined && !/^[a-f0-9]{64}$/i.test(sha256)) throw Error('Invalid expected SHA-256.');
  const path=drivePath(positionals[0]);
  if(win32.extname(path).toLowerCase()!=='.mdz') throw Error('Expected a .mdz archive.');
  if(within!==undefined) {
    const root=drivePath(within);
    if(!lstatSync(root).isDirectory()) throw Error('Expected a private transfer directory.');
    const rel=win32.relative(realpathSync.native(root),realpathSync.native(path));
    if(!rel || rel==='..' || rel.startsWith('..\\') || win32.isAbsolute(rel))
      throw Error('Archive is outside the transfer directory.');
  }
  checkFile(path,sha256);
  const label=win32.basename(path).replace(/[[\]*_~\x60]/g,'\\$&');
  const dest=path.replaceAll('\\','/');
  return '['+label+']('+(/[\s()]/.test(dest)?'<'+dest+'>':dest)+')';
}

try { console.log(link()); }
catch(error) {
  console.error(error.code?'Cannot verify the local archive ('+error.code+').':error.message);
  process.exitCode=1;
}
