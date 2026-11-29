'use strict';

// Source-only ZIP writer using Node built-ins. No shell or external ZIP tool.
const fs = require('node:fs');
const path = require('node:path');
const { deflateRawSync } = require('node:zlib');

const root = path.resolve(__dirname, '..');
const output = path.join(root, 'submission', '241828.zip');
const rootFiles = [
  'README.md', 'requests.http', 'package.json', 'package-lock.json',
  'tsconfig.json', 'tsconfig.build.json', 'nest-cli.json', '.env.example', '.gitignore',
];
const folderExtensions = {
  src: new Set(['.ts']),
  test: new Set(['.ts', '.json']),
  docs: new Set(['.md', '.txt']),
  scripts: new Set(['.cjs', '.js', '.mjs']),
};
const files = [...rootFiles];

function walk(relative, extensions) {
  for (const entry of fs.readdirSync(path.join(root, relative), { withFileTypes: true })) {
    const name = path.posix.join(relative, entry.name);
    if (entry.isSymbolicLink()) throw new Error(`Refusing symlink: ${name}`);
    if (entry.name.startsWith('.') || ['node_modules', 'dist', 'submission'].includes(entry.name)) continue;
    if (entry.isDirectory()) walk(name, extensions);
    else if (entry.isFile() && extensions.has(path.extname(entry.name))) files.push(name);
  }
}
for (const [folder, extensions] of Object.entries(folderExtensions)) walk(folder, extensions);
files.sort();
for (const required of ['test/acceptance.test.ts', 'test/store.test.ts', 'docs/test-output.txt', 'docs/architecture.md', 'docs/requirements.md']) {
  if (!files.includes(required)) throw new Error(`Missing submission evidence/source: ${required}`);
}
if (files.length > 65535) throw new Error('Too many files for a standard ZIP.');

const crcTable = Array.from({ length: 256 }, (_, value) => {
  for (let bit = 0; bit < 8; bit++) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  return value >>> 0;
});
function crc32(data) {
  let value = 0xffffffff;
  for (const byte of data) value = crcTable[(value ^ byte) & 0xff] ^ (value >>> 8);
  return (value ^ 0xffffffff) >>> 0;
}
function dosDateTime(date) {
  const year = Math.max(1980, Math.min(2107, date.getFullYear()));
  return {
    time: (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >>> 1),
    date: ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
  };
}

const localParts = [];
const centralParts = [];
let offset = 0;
for (const relative of files) {
  const absolute = path.resolve(root, relative);
  if (!absolute.startsWith(root + path.sep)) throw new Error(`Outside project: ${relative}`);
  const stat = fs.lstatSync(absolute);
  if (!stat.isFile() || stat.isSymbolicLink()) throw new Error(`Not a regular source file: ${relative}`);
  const data = fs.readFileSync(absolute);
  const compressed = deflateRawSync(data);
  const filename = Buffer.from(relative.replaceAll('\\', '/'), 'utf8');
  const checksum = crc32(data);
  const stamp = dosDateTime(stat.mtime);
  if (Math.max(data.length, compressed.length, offset) > 0xffffffff) throw new Error('ZIP64 would be required.');

  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(20, 4);
  local.writeUInt16LE(0x0800, 6); // UTF-8 names
  local.writeUInt16LE(8, 8); // Deflate
  local.writeUInt16LE(stamp.time, 10);
  local.writeUInt16LE(stamp.date, 12);
  local.writeUInt32LE(checksum, 14);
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
console.log(`Created ${path.relative(root, output)} with ${files.length} source/configuration/evidence files.`);
console.log('Excluded .env, dependencies, build output, Git metadata, and submission archives.');
