#!/usr/bin/env node
/* eslint-disable no-console */
const fs = require('fs');
const path = require('path');

const repoRoot = path.resolve(__dirname, '..');
const trxPath = process.argv[2]
  ? path.resolve(process.argv[2])
  : path.join(repoRoot, 'reports', 'cas-regression', 'cas-regression.trx');

if (!fs.existsSync(trxPath)) {
  console.error(`TRX file not found: ${trxPath}`);
  process.exit(1);
}

const xml = fs.readFileSync(trxPath, 'utf8');

function getAttr(source, attrName) {
  const re = new RegExp(`${attrName}="([^"]*)"`, 'i');
  const m = source.match(re);
  return m ? m[1] : '';
}

const countersMatch = xml.match(/<Counters\s+[^>]*\/>/i);
if (!countersMatch) {
  console.error('Could not find <Counters /> in TRX file.');
  process.exit(1);
}

const counters = countersMatch[0];
const total = Number(getAttr(counters, 'total') || 0);
const executed = Number(getAttr(counters, 'executed') || 0);
const passed = Number(getAttr(counters, 'passed') || 0);
const failed = Number(getAttr(counters, 'failed') || 0);
const error = Number(getAttr(counters, 'error') || 0);
const timeout = Number(getAttr(counters, 'timeout') || 0);
const aborted = Number(getAttr(counters, 'aborted') || 0);
const inconclusive = Number(getAttr(counters, 'inconclusive') || 0);
const passedButRunAborted = Number(getAttr(counters, 'passedButRunAborted') || 0);
const notRunnable = Number(getAttr(counters, 'notRunnable') || 0);
const notExecuted = Number(getAttr(counters, 'notExecuted') || 0);
const disconnected = Number(getAttr(counters, 'disconnected') || 0);
const warning = Number(getAttr(counters, 'warning') || 0);
const completed = Number(getAttr(counters, 'completed') || 0);
const inProgress = Number(getAttr(counters, 'inProgress') || 0);
const pending = Number(getAttr(counters, 'pending') || 0);

console.log('CAS Regression Summary');
console.log(`TRX: ${trxPath}`);
console.log(`Total: ${total}`);
console.log(`Executed: ${executed}`);
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
console.log(`NotExecuted: ${notExecuted}`);

const failedBlocks = [...xml.matchAll(/<UnitTestResult\b[^>]*outcome="Failed"[^>]*>/gi)];
if (failedBlocks.length) {
  console.log('\nFailed Tests:');
  for (const block of failedBlocks) {
    const tag = block[0];
    const name = getAttr(tag, 'testName') || '(unknown)';
    const duration = getAttr(tag, 'duration') || '';
    if (duration) {
      console.log(`- ${name} (${duration})`);
    } else {
      console.log(`- ${name}`);
    }
  }
}

const hasInstabilitySignals = [error, timeout, aborted, disconnected, warning, inProgress, pending].some((v) => v > 0);
if (hasInstabilitySignals) {
  console.log('\nAdditional Counters:');
  console.log(`Error: ${error}`);
  console.log(`Timeout: ${timeout}`);
  console.log(`Aborted: ${aborted}`);
  console.log(`Inconclusive: ${inconclusive}`);
  console.log(`PassedButRunAborted: ${passedButRunAborted}`);
  console.log(`NotRunnable: ${notRunnable}`);
  console.log(`Disconnected: ${disconnected}`);
  console.log(`Warning: ${warning}`);
  console.log(`Completed: ${completed}`);
  console.log(`InProgress: ${inProgress}`);
  console.log(`Pending: ${pending}`);
}

process.exit(failed > 0 ? 1 : 0);
