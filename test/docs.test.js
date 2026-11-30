// The documentation must not claim more than the repository holds, and must carry
// the license and attribution Apache-2.0 requires.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './helpers/variant.js';

const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const report = JSON.parse(read('resurrection-report.json'));
const readme = read('README.md');
const provenance = read('PROVENANCE.md');

test('LICENSE is the full Apache License 2.0 text', () => {
  const text = read('LICENSE');
  assert.match(text, /Apache License\s+Version 2\.0, January 2004/);
  assert.match(text, /TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION/);
  assert.match(text, /END OF TERMS AND CONDITIONS/);
  assert.ok(text.length > 10000, 'the full text is about 11 KB');
});

test('NOTICE keeps the Mozilla copyright line from the original', () => {
  assert.match(read('NOTICE'), /Copyright 2012, Mozilla Foundation/);
});

test('documents do not claim agents, modules, classes or a different pipeline', () => {
  const claimed = /multi-agent|orchestrator|exorcist|alchemist|async\/await|ES6\+ module|class Calculator|pointer events/i;
  for (const [name, text] of [['README.md', readme], ['PROVENANCE.md', provenance], ['package.json', read('package.json')]]) {
    assert.doesNotMatch(text, claimed, `${name} claims something the tool does not do`);
  }
});

test('the numbers in README.md are the numbers in the report', () => {
  const m = report.metrics;
  const row = (label) => {
    const hit = readme.match(new RegExp(`\\|\\s*${label}\\s*\\|\\s*(\\d+)`, 'i'));
    assert.ok(hit, `README.md has no "${label}" row`);
    return Number(hit[1]);
  };
  assert.equal(row('Files scanned'), m.files_scanned);
  assert.equal(row('Files transformed'), m.files_transformed);
  assert.equal(row('Files skipped'), m.files_skipped);
  assert.equal(row('Lines changed'), m.lines_changed);
  assert.equal(row('Legacy patterns removed'), m.legacy_patterns_removed);
});

test('PROVENANCE.md names the upstream commits it relies on', () => {
  for (const sha of ['7378e497d0', '53dd83d7']) assert.match(provenance, new RegExp(sha));
  assert.match(provenance, /Apache License,? (Version )?2\.0/);
});
