// Re-runs the GhostRepo CLI on legacy/ and requires resurrected/ and
// resurrection-report.json to match what it produces, byte for byte (the report
// is compared without its timestamp, target and repository fields: they depend on
// where and when the CLI runs (the folder name, the path), not on what it does to
// the code).
//
//   GHOSTREPO_DIR=../GhostRepo node scripts/verify-reproducible.mjs
//
// Use a checkout with LF line endings (git clone -c core.autocrlf=false), because
// the engine keeps the line endings it finds.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ghostrepo = process.env.GHOSTREPO_DIR && path.resolve(process.env.GHOSTREPO_DIR);
if (!ghostrepo || !fs.existsSync(path.join(ghostrepo, 'resurrect'))) {
  console.error('Set GHOSTREPO_DIR to a GhostRepo checkout (the folder that holds the `resurrect` file).');
  process.exit(2);
}

const work = fs.mkdtempSync(path.join(os.tmpdir(), 'showcase-verify-'));
const run = spawnSync(process.execPath, [path.join(ghostrepo, 'resurrect'), root, '--path', 'legacy'], {
  cwd: work,
  encoding: 'utf8',
});
if (run.status !== 0) {
  console.error(run.stdout, run.stderr);
  console.error(`resurrect exited with ${run.status}`);
  process.exit(1);
}

const outParent = path.join(work, 'resurrected');
const [outName] = fs.readdirSync(outParent);
const produced = path.join(outParent, outName);

function list(dir, base = dir) {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap((e) => (e.isDirectory() ? list(path.join(dir, e.name), base) : [path.relative(base, path.join(dir, e.name)).split(path.sep).join('/')]))
    .sort();
}

const problems = [];
const mine = list(path.join(root, 'resurrected'));
const theirs = list(produced);
if (JSON.stringify(mine) !== JSON.stringify(theirs)) {
  problems.push(`file lists differ:\n  committed: ${mine.join(', ')}\n  produced:  ${theirs.join(', ')}`);
}
for (const rel of mine.filter((f) => theirs.includes(f))) {
  if (Buffer.compare(fs.readFileSync(path.join(root, 'resurrected', rel)), fs.readFileSync(path.join(produced, rel))) !== 0) {
    problems.push(`content differs: resurrected/${rel}`);
  }
}

const strip = (r) => {
  const { timestamp, target, repository, ...rest } = r;
  return rest;
};
const committed = JSON.parse(fs.readFileSync(path.join(root, 'resurrection-report.json'), 'utf8'));
const fresh = JSON.parse(fs.readFileSync(path.join(work, 'resurrection-report.json'), 'utf8'));
if (JSON.stringify(strip(committed)) !== JSON.stringify(strip(fresh))) {
  problems.push('resurrection-report.json differs from the fresh report (ignoring timestamp, target and repository)');
}

fs.rmSync(work, { recursive: true, force: true });

if (problems.length) {
  console.error('NOT reproducible:\n- ' + problems.join('\n- '));
  process.exit(1);
}
console.log(`Reproducible: ${mine.length} files and the report match a fresh run of the GhostRepo CLI.`);
