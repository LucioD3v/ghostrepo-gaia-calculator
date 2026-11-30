// A comparison test that never fails proves nothing. These are the naive
// search-and-replace "modernizations" GhostRepo exists to avoid. Applied to the
// original, each one must be caught by the same key-sequence comparison that
// vouches for the resurrected version.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadVariant } from './helpers/variant.js';

const NAIVE = {
  'every == and != made strict': (code) =>
    code.replace(/([^=!])==([^=])/g, '$1===$2').replace(/!=([^=])/g, '!==$1'),
  // Note: `var` to `let` everywhere is NOT listed. In this calculator it happens to be
  // safe (no closures in loops, no use before declaration), which is why a rewrite has to be
  // judged site by site, as the engine does, and not by a rule of thumb.
  'every var made const': (code) => code.replace(/\bvar\b/g, 'const'),
  'every innerHTML made textContent': (code) => code.replace(/\.innerHTML\b/g, '.textContent'),
};

const KEYS = [
  ['value', '1'], ['value', '2'], ['value', '.'], ['value', '5'],
  ['operator', '+'], ['operator', '-'], ['operator', '\u00d7'],
  ['value', '3'], ['command', '='], ['command', 'C'],
];

function lcg(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

// Markup in the display value: the only input where innerHTML and textContent differ.
function markupState(variant) {
  variant.Calculator.stack = ['<b>1</b>', '&amp;'];
  variant.Calculator.updateDisplay();
  return variant.snapshot();
}

// True when the rewritten code is told apart from the original: it fails to
// load, throws, or shows a different state after some key.
function detected(rewrite) {
  try {
    loadVariant('legacy', rewrite);
  } catch {
    return true;
  }
  try {
    if (markupState(loadVariant('legacy', rewrite)) !== markupState(loadVariant('legacy'))) return true;
  } catch {
    return true;
  }
  for (let seed = 1; seed <= 60; seed++) {
    const rand = lcg(seed);
    const original = loadVariant('legacy');
    const candidate = loadVariant('legacy', rewrite);
    for (let i = 0; i < 10; i++) {
      const [type, value] = KEYS[Math.floor(rand() * KEYS.length)];
      let a, b;
      try { original.press(type, value); a = original.snapshot(); } catch { a = 'threw'; }
      try { candidate.press(type, value); b = candidate.snapshot(); } catch { b = 'threw'; }
      if (a !== b) return true;
    }
  }
  return false;
}

for (const [label, rewrite] of Object.entries(NAIVE)) {
  test(`the comparison catches a naive rewrite: ${label}`, () => {
    assert.equal(detected(rewrite), true, `not caught: ${label}`);
  });
}
