import fs from 'node:fs';
const sw=fs.readFileSync(new URL('../sw.js',import.meta.url),'utf8');
const cache=sw.match(/const CACHE = '([^']+)'/)?.[1];
const shell=[...sw.matchAll(/'([^']+\.(?:html|css|js|json|svg|png|webmanifest))'/g)].map(m=>m[1]);
const missing=[...new Set(shell)].filter(p=>!fs.existsSync(new URL('../'+p,import.meta.url)));
console.log({cache,shellEntries:new Set(shell).size,missing});
if(!cache||missing.length) process.exit(1);
