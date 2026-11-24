#!/usr/bin/env node
/* eslint-disable no-console */
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

function parseArgs(argv) {
  const result = {
    mode: 'full',
    useCase: '',
    configuration: 'Release',
    dotnetPath: process.env.DOTNET_EXE || path.join(process.env.USERPROFILE || '', '.dotnet', 'dotnet.exe'),
  };

  for (let i = 2; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--mode' && argv[i + 1]) {
      result.mode = argv[++i];
      continue;
    }
    if (arg === '--useCase' && argv[i + 1]) {
      result.useCase = argv[++i];
      continue;
    }
    if (arg === '--configuration' && argv[i + 1]) {
      result.configuration = argv[++i];
      continue;
    }
    if (arg === '--dotnetPath' && argv[i + 1]) {
      result.dotnetPath = argv[++i];
    }
  }

  return result;
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

function run(exe, args, cwd, env = process.env) {
  const res = spawnSync(exe, args, {
    cwd,
    env,
    stdio: 'inherit',
    shell: false,
  });

  if (typeof res.status === 'number') {
    return res.status;
  }
  return 1;
}

const args = parseArgs(process.argv);
if (!['list', 'full', 'single'].includes(args.mode)) {
  fail(`Invalid mode: ${args.mode}. Use list|full|single`);
}

const repoRoot = path.resolve(__dirname, '..');
const projectDirs = ['CAS-API-remote', 'CAS-API'].flatMap((apiDir) =>
  ['CAS.EndToEndTests', 'CAS.RegressionTests'].map((name) => path.join(repoRoot, apiDir, 'test', name))
);
const projectDir = projectDirs.find((dir) =>
  fs.existsSync(path.join(dir, `${path.basename(dir)}.csproj`))
) || projectDirs[0];
const projectFile = path.join(projectDir, `${path.basename(projectDir)}.csproj`);
const settingsFile = [
  path.join(projectDir, 'local.settings.json'),
  ...projectDirs.map((dir) => path.join(dir, 'local.settings.json')),
].find((file) => fs.existsSync(file));
const resultsDir = path.join(repoRoot, 'reports', 'cas-regression');

function getRequiredSdkMajor(csprojPath) {
  try {
    const xml = fs.readFileSync(csprojPath, 'utf8');
    const targetMatch = xml.match(/<TargetFramework>\s*net(\d+)\.\d+\s*<\/TargetFramework>/i);
    if (targetMatch && targetMatch[1]) return Number(targetMatch[1]);
  } catch {
    // fall through to default
  }
  return 10;
}

if (!fs.existsSync(projectFile)) {
  fail(`CAS regression project not found: ${projectFile}`);
}
if (!settingsFile) {
  fail(`Missing local.settings.json in regression project directories: ${projectDirs.join(', ')}`);
}

let dotnetExe = args.dotnetPath;
if (!dotnetExe || !fs.existsSync(dotnetExe)) {
  dotnetExe = 'dotnet';
}

const listRes = spawnSync(dotnetExe, ['--list-sdks'], {
  cwd: projectDir,
  shell: false,
  encoding: 'utf8',
});

if (listRes.error || listRes.status !== 0) {
  fail(`Unable to execute dotnet. Checked: ${dotnetExe}`);
}

const sdkOutput = listRes.stdout || '';
const requiredSdkMajor = getRequiredSdkMajor(projectFile);
const sdkRegex = new RegExp(`^${requiredSdkMajor}\\.`, 'm');
if (!sdkRegex.test(sdkOutput)) {
  fail(`NET ${requiredSdkMajor} SDK not found. Installed SDKs:\n${sdkOutput}`);
}

let settings;
try {
  settings = JSON.parse(fs.readFileSync(settingsFile, 'utf8'));
} catch {
  fail(`local.settings.json is invalid JSON: ${settingsFile}`);
}

const envOverrideKeys = [
  'BASE_URL',
  'TOKEN_URL',
  'CLIENT_ID',
  'CLIENT_SECRET',
  'SCOPES',
  'COSMOS_ACCOUNT_NAME',
  'COSMOS_DATABASE_NAME',
  'PROCESSED_PJR_COSMOS_CONTAINER',
  'RAW_STORAGE_ENDPOINT',
  'FAILED_PROCESSING_CONTAINER',
];

for (const key of envOverrideKeys) {
  const override = (process.env[key] || '').trim();
  if (override) {
    settings[key] = override;
  }
}

const requiredKeys = [
  'BASE_URL',
  'TOKEN_URL',
  'CLIENT_ID',
  'CLIENT_SECRET',
  'SCOPES',
  'COSMOS_ACCOUNT_NAME',
  'COSMOS_DATABASE_NAME',
  'PROCESSED_PJR_COSMOS_CONTAINER',
  'RAW_STORAGE_ENDPOINT',
];

const missing = requiredKeys.filter((k) => {
  const value = String(settings[k] || '').trim();
  return !value;
});
if (missing.length) {
  fail(`local.settings.json missing required keys: ${missing.join(', ')}`);
}

if (/REPLACE|\{.*\}/i.test(String(settings.CLIENT_SECRET || ''))) {
  fail('CLIENT_SECRET looks like a placeholder. Update local.settings.json with a valid secret.');
}

if (!fs.existsSync(resultsDir)) {
  fs.mkdirSync(resultsDir, { recursive: true });
}

console.log(`Using dotnet: ${dotnetExe}`);
console.log(`Mode: ${args.mode}`);

if (args.mode === 'list') {
  process.exit(run(dotnetExe, ['test', projectFile, '--list-tests', '-v', 'minimal'], projectDir));
}

const common = [
  'test',
  projectFile,
  '-c',
  args.configuration,
  '--logger',
  'trx;LogFileName=cas-regression.trx',
  '--results-directory',
  resultsDir,
];

if (args.mode === 'single') {
  if (!args.useCase) {
    fail('single mode requires --useCase, for example --useCase PUC00001-SID00001');
  }
  common.push('--filter', `FullyQualifiedName~${args.useCase}`);
}

process.exit(run(dotnetExe, common, projectDir, { ...process.env, ...settings }));
