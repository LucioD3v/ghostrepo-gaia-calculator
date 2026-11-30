// The report must say what the files say. Every number in resurrection-report.json
// is re-derived here from legacy/ and resurrected/ with code that does not use the
// GhostRepo engine (plain text counting), so a wrong or invented figure fails.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './helpers/variant.js';

const report = JSON.parse(fs.readFileSync(path.join(ROOT, 'resurrection-report.json'), 'utf8'));
const read = (dir, rel) => fs.readFileSync(path.join(ROOT, dir, rel), 'utf8');

function listFiles(dir, base = dir) {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap((e) =>
      e.isDirectory() ? listFiles(path.join(dir, e.name), base) : [path.relative(base, path.join(dir, e.name)).split(path.sep).join('/')],
    )
    .sort();
}

// Remove comments so words in comments are not counted. Good enough for these
// files; the test below checks the counts against the report, so a miscount fails.
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"])\/\/.*$/gm, '$1');
const countVar = (s) => (strip(s).match(/\bvar\s/g) || []).length;
const countInnerHTML = (s) => (strip(s).match(/\.innerHTML\s*=(?!=)/g) || []).length;
const looseLines = (s) =>
  strip(s)
    .split('\n')
    .map((line, i) => (/(^|[^=!<>])==(?!=)|!=(?!=)/.test(line) ? i + 1 : 0))
    .filter(Boolean);

// Same definition the engine documents: symmetric difference of the line multisets.
function lineDiff(a, b) {
  const m = new Map();
  for (const l of a.replace(/\r\n/g, '\n').split('\n')) m.set(l, (m.get(l) || 0) + 1);
  for (const l of b.replace(/\r\n/g, '\n').split('\n')) m.set(l, (m.get(l) || 0) - 1);
  let n = 0;
  for (const v of m.values()) n += Math.abs(v);
  return n;
}

const transformed = report.files.filter((f) => f.transforms_applied.length > 0);

test('legacy/ and resurrected/ contain the same files', () => {
  assert.deepEqual(listFiles(path.join(ROOT, 'resurrected')), listFiles(path.join(ROOT, 'legacy')));
});

test('files the report does not list as transformed are byte-identical to the original', () => {
  const changed = new Set(transformed.map((f) => f.path));
  for (const rel of listFiles(path.join(ROOT, 'legacy'))) {
    const same = Buffer.compare(
      fs.readFileSync(path.join(ROOT, 'legacy', rel)),
      fs.readFileSync(path.join(ROOT, 'resurrected', rel)),
    ) === 0;
    assert.equal(same, !changed.has(rel), `${rel}: ${same ? 'unchanged' : 'changed'} but report says ${changed.has(rel) ? 'transformed' : 'untouched'}`);
  }
});

test('summary numbers match the per-file entries', () => {
  const m = report.metrics;
  assert.equal(m.files_scanned, report.files.length);
  assert.equal(m.files_transformed, transformed.length);
  assert.equal(m.files_skipped, report.files.filter((f) => f.before === null).length);
  const removed = (key) => report.files.reduce((n, f) => n + (f.before ? f.before[key] - f.after[key] : 0), 0);
  assert.equal(m.breakdown.var_to_const_let, removed('var'));
  assert.equal(m.breakdown.insecure_innerHTML, removed('innerHTML'));
  assert.equal(m.breakdown.loose_equality, removed('loose_equality'));
  assert.equal(m.legacy_patterns_removed, Object.values(m.breakdown).reduce((a, b) => a + b, 0));
});

test('lines_changed is the line difference between legacy/ and resurrected/ (recomputed)', () => {
  let total = 0;
  for (const f of transformed) total += lineDiff(read('legacy', f.path), read('resurrected', f.path));
  assert.equal(report.metrics.lines_changed, total);
});

test('before and after counts match an independent text count of each transformed file', () => {
  for (const f of transformed) {
    const before = read('legacy', f.path);
    const after = read('resurrected', f.path);
    assert.equal(countVar(before), f.before.var, `${f.path}: var before`);
    assert.equal(countVar(after), f.after.var, `${f.path}: var after`);
    assert.equal(countInnerHTML(before), f.before.innerHTML, `${f.path}: innerHTML before`);
    assert.equal(countInnerHTML(after), f.after.innerHTML, `${f.path}: innerHTML after`);
    assert.equal(looseLines(before).length, f.before.loose_equality, `${f.path}: == before`);
    assert.equal(looseLines(after).length, f.after.loose_equality, `${f.path}: == after`);
  }
});

test('every site left in the code is listed as skipped, on the right line', () => {
  for (const f of transformed) {
    const lines = read('resurrected', f.path).split('\n');
    const skipped = (t) => f.skipped.filter((s) => s.transform === t).map((s) => s.line).sort((a, b) => a - b);

    // Loose equalities: the lines that still contain one are exactly the listed lines.
    assert.deepEqual(looseLines(read('resurrected', f.path)), skipped('loose_equality'), `${f.path}: loose equality`);

    for (const line of skipped('var_to_const_let')) assert.match(lines[line - 1], /\bvar\b/, `${f.path}:${line} should still hold a var`);
    for (const line of skipped('insecure_innerHTML')) assert.match(lines[line - 1], /innerHTML/, `${f.path}:${line} should still hold innerHTML`);
    assert.equal(skipped('var_to_const_let').length, f.after.var, `${f.path}: every var left is listed`);
  }
});

test('the resurrected code uses no syntax the engine does not produce', () => {
  for (const f of transformed) {
    const code = strip(read('resurrected', f.path));
    for (const banned of [/\bclass\s+\w/, /^\s*import\s/m, /^\s*export\s/m, /=>/, /\basync\b/, /\bawait\b/, /pointerdown|pointerup/]) {
      assert.doesNotMatch(code, banned, `${f.path} contains ${banned}`);
    }
  }
});

test('the report names the real tool and the real target', () => {
  assert.equal(report.agent_signature, 'GhostRepo resurrect CLI');
  assert.equal(report.status, 'RESURRECTED');
  assert.equal(report.target.url, 'https://github.com/LucioD3v/ghostrepo-gaia-calculator');
  assert.equal(report.target.path, 'legacy');
});
