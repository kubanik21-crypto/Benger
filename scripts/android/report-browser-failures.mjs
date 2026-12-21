import {readFile} from 'node:fs/promises';
// Only repository test basenames/line numbers may become annotations. Never copy log payloads.
const raw=await readFile(process.argv[2],'utf8');
const seen=new Set();for(const match of raw.matchAll(/^test at ([a-z0-9-]+\.browser\.test\.js):(\d{1,6}):\d+/gm)){const key=match[1]+':'+match[2];if(seen.has(key)||seen.size>=20)continue;seen.add(key);console.log(`::error file=${match[1]},line=${match[2]}::Chromium regression failed in ${match[1]}`);}
if(!seen.size)console.log('::error::Chromium regression failed; no safe test filename available.');
