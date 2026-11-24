#!/usr/bin/env node
/* eslint-disable no-console */
const { spawnSync } = require('child_process');
const path = require('path');

const FEED_NAME = 'caseys-artifacts';
const FEED_URL = 'https://pkgs.dev.azure.com/caseys01/_packaging/a7ce2c59-b1ee-4d1c-bfee-171379970dff/nuget/v3/index.json';
const dotnetExe = process.env.DOTNET_EXE || path.join(process.env.USERPROFILE || '', '.dotnet', 'dotnet.exe');
const dotnet = dotnetExe;

function run(args) {
  const res = spawnSync(dotnet, args, { stdio: 'inherit', shell: false });
  return typeof res.status === 'number' ? res.status : 1;
}

const pat = (process.env.AZDO_NUGET_PAT || process.env.AZURE_ARTIFACTS_PAT || '').trim();
if (!pat) {
  console.error('Missing PAT. Set AZDO_NUGET_PAT or AZURE_ARTIFACTS_PAT and re-run.');
  process.exit(1);
}

let code = run(['nuget', 'list', 'source']);
if (code !== 0) process.exit(code);

// Add or update source to ensure URL is correct.
code = run(['nuget', 'add', 'source', FEED_URL, '--name', FEED_NAME]);
if (code !== 0) {
  code = run(['nuget', 'update', 'source', FEED_NAME, '--source', FEED_URL]);
  if (code !== 0) process.exit(code);
}

code = run([
  'nuget',
  'update',
  'source',
  FEED_NAME,
  '--username',
  'azdo',
  '--password',
  pat,
  '--store-password-in-clear-text',
]);

if (code !== 0) process.exit(code);

console.log('NuGet source authenticated for CAS private feed.');
