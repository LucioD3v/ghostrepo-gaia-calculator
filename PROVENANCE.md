# Provenance and attribution

## Original source

| | |
|---|---|
| **Upstream project** | [`mozilla-b2g/gaia`](https://github.com/mozilla-b2g/gaia), the HTML5 interface of Firefox OS (Boot 2 Gecko). The repository is archived (read-only) on GitHub. |
| **Original path** | `apps/calculator/` |
| **Recovered from** | [`7378e497d0`](https://github.com/mozilla-b2g/gaia/commit/7378e497d0) (2012-12-26), the parent of the removal commit |
| **Removed by** | [`53dd83d7`](https://github.com/mozilla-b2g/gaia/commit/53dd83d7) (2012-12-27), *"Bug 822565 - Remove the calculator app"*, which deleted the 13 files of `apps/calculator/` |
| **License** | Apache License 2.0, Copyright 2012, Mozilla Foundation (the `LICENCE` file of Gaia at the recovered commit) |

`legacy/` holds the 13 recovered files, unmodified, so every change can be audited line by line.

## License

The full Apache License 2.0 text is in [`LICENSE`](LICENSE). The upstream copyright notice is kept in [`NOTICE`](NOTICE). This repository is a derivative work and is distributed under the same license. Credit for the calculator belongs to the Gaia team and Mozilla. GhostRepo did not write its logic.

## What was changed, and by what

`resurrected/` was produced by the GhostRepo `resurrect` CLI from `legacy/`, with no manual edits. The CLI changed 58 lines in 2 files:

- 28 `var` declarations became `const` or `let`, each one only where the engine proved scoping is unchanged.
- 1 `innerHTML` assignment of a plain-text literal became `textContent`.

Everything else was left as it was, and each site is listed with its line and reason in [`resurrection-report.json`](resurrection-report.json).

Business logic is untouched. `npm test` compares `legacy/` and `resurrected/` (the 20 formulas of the original self-test, 30 more formulas, 300 key sequences) and requires identical results.

## History

An earlier version of this repository held a `src/` folder, a broader modernization that goes beyond what GhostRepo does today, with a README that described a different, agent-based pipeline. The current GhostRepo does not do that, and that `src/` cannot be reproduced from it, so it was removed to keep this repository honest and checkable. It is still available in the git history, at commit `2e5bfbe`.

## How to reproduce

See "Reproduce the resurrection" in the [README](README.md). CI repeats it on every push against a pinned GhostRepo commit.
