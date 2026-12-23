import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

// Refuse to package a local document if it replaced one of the public samples.
const hashes={
  'Orbit-Notes.mdz':'19a91ba6faa20fa4d8e1cd8067b09b16b0fee4ace62de39e36044d9711d348ff',
  'Inside-MDZ.mdz':'6b949cba0b1ff27fbd35a28aae719ed07048aaaa5ca5196bda24cf656ce2ae3a',
  'routing-test.mdz':'30013f3e34514a00426715477ca06f03a228300fd16c9b5de41209f7df218c19'
};
export function fixture(name) {
  if(!Object.hasOwn(hashes,name)) throw Error('Unknown fixture '+name);
  const data=readFileSync(new URL('../'+name,import.meta.url));
  if(createHash('sha256').update(data).digest('hex')!==hashes[name])
    throw Error('Restore the original sample before packaging: '+name);
  return data;
}
