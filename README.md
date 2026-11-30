# GhostRepo showcase: the Firefox OS Calculator

This repository is the worked example for [GhostRepo](https://github.com/LucioD3v/GhostRepo), a tool that modernizes legacy JavaScript only where the syntax proves the change is safe. It holds a dead app, what GhostRepo produced from it, and the tests that check that the two behave the same.

GhostRepo is a command-line tool and a browser app built on AST codemods. It is not an AI agent pipeline, and nothing in this repository was written by one.

## The patient

The Calculator app of Mozilla's Gaia, the HTML5 interface of Firefox OS.

- Commit [`53dd83d7`](https://github.com/mozilla-b2g/gaia/commit/53dd83d7) removed it from Gaia on 2012-12-27 (*"Bug 822565 - Remove the calculator app"*).
- The whole [`mozilla-b2g/gaia`](https://github.com/mozilla-b2g/gaia) repository is now archived (read-only) on GitHub.

The original source was recovered from [`7378e497d0`](https://github.com/mozilla-b2g/gaia/commit/7378e497d0), the parent of the removal commit.

## What is in this repository

| Folder or file | What it is |
|---|---|
| `legacy/` | The original 13 files, unmodified. This is the input. |
| `resurrected/` | The output of the GhostRepo `resurrect` CLI on `legacy/`. Nothing was edited by hand. |
| `resurrection-report.json` | The report the CLI wrote: every number, and every site it left alone with the line and the reason. |
| `test/` | Tests that compare `legacy/` with `resurrected/` and check the report against the files. |
| `PROVENANCE.md`, `LICENSE`, `NOTICE` | Where the code came from and under which license. |

## What GhostRepo changed

Measured by the CLI and re-checked by `test/report.test.js`:

| Metric | Value |
|---|---|
| Files scanned | 5 |
| Files transformed | 2 |
| Files skipped | 2 |
| Lines changed | 58 |
| Legacy patterns removed | 29 |

The 29 are 28 `var` declarations turned into `const` or `let` and 1 `innerHTML` assignment turned into `textContent`. The two skipped files are Firefox OS integration tests that use `yield` in a way the parser rejects. They are copied through unchanged and listed in the report.

## What GhostRepo left alone, and why

The report lists every site it did not change. For this app:

- **11 loose equality comparisons** (`==`, `!=`): the types of the operands cannot be proven from the syntax. One is the coercion idiom `(value - 0) == value`, which turns `false` forever if made strict.
- **3 `var` declarations**: `var Calculator` is at global scope, one sits in a `switch` case, and one is a `for` loop initializer in `parser.js`.
- **1 `innerHTML` assignment** (`display.innerHTML = outval`): the value is dynamic, so it is flagged for a human and not rewritten.
- **1 dead vendor API** (`style.MozTransform`): reported, never rewritten.

The resurrected calculator is therefore still ES5 in shape: a global `Calculator` object, `Parser.prototype`, mouse events. GhostRepo does not convert to classes, modules, arrow functions or `async` code, because it cannot yet prove those changes safe.

## How we know it still calculates the same

`npm test` runs, with Node's built-in test runner and no dependencies:

1. The 20 formulas of the original's own self-test, on `legacy/` and on `resurrected/`.
2. 30 more formulas, including malformed ones: same result or same thrown error on both.
3. 300 generated key sequences pressed on both calculators, comparing the whole visible state after every key.
4. A check that markup in the display value is still treated as markup on both, which is the one place the skipped `innerHTML` line matters.
5. Sensitivity tests: naive search-and-replace rewrites of the original (`==` to `===`, `var` to `const`, `innerHTML` to `textContent`) must be caught by the same comparison.
6. Report tests: every number in the report is recomputed from the files by plain text counting, without GhostRepo code.

The tests run both versions in a `node:vm` sandbox with a small fake DOM. They have not been run in a real browser, and Firefox OS itself is not available to run the app.

## Reproduce the resurrection

```bash
git clone https://github.com/LucioD3v/GhostRepo
cd GhostRepo && npm ci && cd ..
git clone -c core.autocrlf=false https://github.com/LucioD3v/ghostrepo-gaia-calculator
cd ghostrepo-gaia-calculator
GHOSTREPO_DIR=../GhostRepo npm run verify:reproducible
```

The script runs the CLI on `legacy/` and requires `resurrected/` and the report to match byte for byte (ignoring the timestamp, target and repository name, which depend on where it runs). CI does the same on every push, with GhostRepo pinned to a fixed commit.

You can also try it without installing anything: paste `https://github.com/LucioD3v/ghostrepo-gaia-calculator/tree/main/legacy` into the [GhostRepo web app](https://luciod3v.github.io/GhostRepo/).

## License

Apache License 2.0, the license of the original code. See [`LICENSE`](LICENSE), [`NOTICE`](NOTICE) and [`PROVENANCE.md`](PROVENANCE.md). Credit for the calculator belongs to the Gaia team and Mozilla.
