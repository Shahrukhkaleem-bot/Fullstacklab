'use strict';
// Runs the API (port 3000) and the React dev server (port 5173) together. Ctrl+C stops both.
const { spawn } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
for (const [folder, script] of [['backend', 'start:dev'], ['frontend', 'dev']]) {
  const child = spawn(`npm run ${script}`, { cwd: path.join(root, folder), stdio: 'inherit', shell: true });
  child.on('exit', (code) => { if (code) console.error(`${folder} stopped with exit code ${code}`); });
}
