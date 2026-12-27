import { readFileSync, writeFileSync } from 'node:fs';
const s = readFileSync('src/assets/turntable.svg', 'utf8');
const start = s.indexOf('<g id="tt-record">');
const end = s.indexOf('<g id="tt-spindle">');
const chunk = s.slice(start, end);
const pretty = chunk
  .replace(/></g, '>\n<')
  .replace(/ d="[^"]*"/g, ' d="…"');
writeFileSync(process.env.TEMP + '/tt-chunk-pretty.txt', pretty);
console.log(pretty.split('\n').map((l) => l.slice(0, 240)).join('\n'));
