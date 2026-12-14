'use strict';
const { spawnSync } = require('node:child_process');
if (!process.env.FIXFLOW_TEST_DATABASE_URL || process.env.FIXFLOW_ALLOW_TEST_RESET !== 'true') {
  console.error('Set FIXFLOW_TEST_DATABASE_URL to a disposable database and FIXFLOW_ALLOW_TEST_RESET=true. This suite resets FixFlow test records.');
  process.exit(1);
}
const result=spawnSync(process.execPath,['-r','ts-node/register','--test','--test-concurrency=1','test/*.test.ts'],{stdio:'inherit',windowsHide:true,env:process.env});
process.exit(result.status ?? 1);
