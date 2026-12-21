import {readFile,readdir} from 'node:fs/promises';
// Only repository test basenames/line numbers may become annotations. Never copy log payloads.
const raw=await readFile(process.argv[2],'utf8');
const allowed=new Set((await readdir('.')).filter(n=>/^[a-z0-9-]+\.browser\.test\.js$/.test(n)));
const seen=new Set();for(const match of raw.matchAll(/(?:^test at |^\s*location:\s*['"]?(?:[A-Za-z0-9._/-]+\/)?)([a-z0-9-]+\.browser\.test\.js):(\d{1,6}):\d+/gm)){if(!allowed.has(match[1]))continue;const key=match[1]+':'+match[2];if(seen.has(key)||seen.size>=20)continue;seen.add(key);console.log(`::error file=${match[1]},line=${match[2]}::Chromium regression failed in ${match[1]}`);}
if(!seen.size)console.log('::error::Chromium regression failed; no safe test filename available.');
