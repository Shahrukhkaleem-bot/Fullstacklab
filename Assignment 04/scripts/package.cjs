'use strict';

// Builds the app and writes submission/241828.zip using Node built-ins.
// Dependencies, real .env files and earlier archives are never included.
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { deflateRawSync } = require('node:zlib');

const root = path.resolve(__dirname, '..');
const output = path.join(root, 'submission', '241828.zip');

const build = spawnSync('npm run build', { cwd: root, stdio: 'inherit', shell: true });
if (build.status !== 0) throw new Error('Build failed; no archive was written.');

const files = [];
const skippedFolders = new Set(['node_modules', 'submission', '.temp', '.branches', '.git']);
function walk(relative) {
  for (const entry of fs.readdirSync(path.join(root, relative), { withFileTypes: true })) {
    const name = path.posix.join(relative, entry.name);
    if (entry.isSymbolicLink()) continue;
    if (entry.isDirectory()) { if (!skippedFolders.has(entry.name)) walk(name); continue; }
    if (entry.name.startsWith('.') && !['.env.example', '.gitignore'].includes(entry.name)) continue;
    if (!/\.(map|log|zip|tsbuildinfo|pem|crt|cer)$/i.test(entry.name)) files.push(name);
  }
}
walk('');
for (const required of ['README.md', 'backend/dist/main.js', 'frontend/dist/index.html', 'frontend/src/App.jsx']) {
  if (!files.includes(required)) throw new Error(`Missing from submission: ${required}`);
}
files.sort();

const crcTable = Array.from({ length: 256 }, (_, value) => {
  for (let bit = 0; bit < 8; bit++) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  return value >>> 0;
});
function crc32(data) {
  let value = 0xffffffff;
  for (const byte of data) value = crcTable[(value ^ byte) & 0xff] ^ (value >>> 8);
  return (value ^ 0xffffffff) >>> 0;
}

const now = new Date();
const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >>> 1);
const dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
const localParts = [];
const centralParts = [];
let offset = 0;
for (const relative of files) {
  const data = fs.readFileSync(path.join(root, relative));
  const compressed = deflateRawSync(data);
  const filename = Buffer.from(relative, 'utf8');

  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(20, 4);
  local.writeUInt16LE(0x0800, 6); // UTF-8 names
  local.writeUInt16LE(8, 8); // Deflate
  local.writeUInt16LE(dosTime, 10);
  local.writeUInt16LE(dosDate, 12);
  local.writeUInt32LE(crc32(data), 14);
  local.writeUInt32LE(compressed.length, 18);
  local.writeUInt32LE(data.length, 22);
  local.writeUInt16LE(filename.length, 26);
  localParts.push(local, filename, compressed);

  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50, 0);
  central.writeUInt16LE(20, 4);
  local.copy(central, 6, 4, 30);
  central.writeUInt32LE(offset, 42);
  centralParts.push(central, filename);
  offset += local.length + filename.length + compressed.length;
}
const centralDirectory = Buffer.concat(centralParts);
const end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0);
end.writeUInt16LE(files.length, 8);
end.writeUInt16LE(files.length, 10);
end.writeUInt32LE(centralDirectory.length, 12);
end.writeUInt32LE(offset, 16);

fs.mkdirSync(path.dirname(output), { recursive: true });
fs.writeFileSync(output, Buffer.concat([...localParts, centralDirectory, end]));
console.log(`Created ${path.relative(root, output)} with ${files.length} files (no node_modules or .env).`);
