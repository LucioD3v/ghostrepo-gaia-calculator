// Zero Breaking Logic for the showcase: the original (legacy/) and the version
// GhostRepo produced (resurrected/) must behave the same.
//
// 1. The 20 formulas from the original's own built-in self-test, on both versions.
// 2. The same extra formulas, including malformed ones, on both: same result or
//    same thrown error.
// 3. Many key sequences pressed on both calculators, comparing the whole visible
//    state after every key (stack, display text and markup, style, error flag,
//    pending timers).
//
// Run: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadVariant, evaluate } from './helpers/variant.js';

// Copied verbatim from Calculator.test in legacy/js/calculator.js.
const SELF_TEST = [
  ['1+1', 2],
  ['3+4*2/(1-5)', 1],
  ['39+4*2/(1-5)', 37],
  ['(39+4)*2/(1-5)', -21.5],
  ['4+-5', -1],
  ['-5*6', -30],
  ['-5.5*6', -33],
  ['-5.5*-6.4', 35.2],
  ['-6-6-6', -18],
  ['6-6-6', -6],
  ['.001 /2', 0.0005],
  ['(0-.001)/2', -0.0005],
  ['-.001/(0-2)', 0.0005],
  ['1000000000000000000000000+1', 1e24],
  ['1000000000000000000000000-1', 1e24],
  ['1e+30+10', 1e30],
  ['1e+30*10', 1e31],
  ['1e+30/100', 1e28],
  ['10/1000000000000000000000000', 1e-23],
  ['10/-1000000000000000000000000', -1e-23],
];

for (const dir of ['legacy', 'resurrected']) {
  for (const [formula, expected] of SELF_TEST) {
    test(`${dir}: ${formula} = ${expected}`, () => {
      assert.equal(evaluate(loadVariant(dir), formula).ok, expected);
    });
  }
}

const EXTRA_FORMULAS = [
  '', '1+', '+', '(', ')', '()', '1/0', '0/0', '--1', '1..2', 'abc', '1 +  2', '2*(3+4)',
  '((1))', '1e5*2', '1/3', '0.1+0.2', '5%2', '1+2)', '(1+2', '9999999999999999*9999999999999999',
  '-(1)', '2--2', '2+-+2', '1e', '.', '..', '1e+', '3*-', '0*1e999',
];

test('same result or same error for extra and malformed formulas', () => {
  const legacy = loadVariant('legacy');
  const resurrected = loadVariant('resurrected');
  for (const f of EXTRA_FORMULAS) {
    assert.deepEqual(evaluate(resurrected, f), evaluate(legacy, f), `formula: ${JSON.stringify(f)}`);
  }
});

// Buttons of the original UI: [data-type, value].
const KEYS = [
  ...'0123456789.'.split('').map((v) => ['value', v]),
  ...['+', '-', '\u00d7', '\u00f7', '*', '/'].map((v) => ['operator', v]),
  ['command', '='],
  ['command', 'C'],
];

// A tiny seeded generator, so a failure is reproducible without a dependency.
function lcg(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

test('same visible state after every key, over 300 key sequences', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const rand = lcg(seed);
    const legacy = loadVariant('legacy');
    const resurrected = loadVariant('resurrected');
    const log = [];
    const length = 3 + Math.floor(rand() * 14);
    for (let i = 0; i < length; i++) {
      const [type, value] = KEYS[Math.floor(rand() * KEYS.length)];
      log.push(`${type}:${value}`);
      let a, b;
      try { legacy.press(type, value); a = legacy.snapshot(); } catch (e) { a = `threw ${e && e.constructor && e.constructor.name}`; }
      try { resurrected.press(type, value); b = resurrected.snapshot(); } catch (e) { b = `threw ${e && e.constructor && e.constructor.name}`; }
      assert.equal(b, a, `seed ${seed}, keys ${log.join(' ')}`);
      if (rand() < 0.2) {
        legacy.flushTimers();
        resurrected.flushTimers();
        assert.equal(resurrected.snapshot(), legacy.snapshot(), `seed ${seed}, after timers, keys ${log.join(' ')}`);
      }
    }
  }
});

test('a typed calculation shows the same display on both versions', () => {
  const legacy = loadVariant('legacy');
  const resurrected = loadVariant('resurrected');
  for (const v of [legacy, resurrected]) {
    for (const k of ['1', '2', '.', '5']) v.press('value', k);
    v.press('operator', '\u00d7');
    v.press('value', '4');
    v.press('command', '=');
  }
  assert.equal(legacy.display.text, '50');
  assert.equal(resurrected.display.text, legacy.display.text);
  assert.equal(resurrected.snapshot(), legacy.snapshot());
});

test('division by zero shows the infinity sign on both versions (no error: 1/0 is Infinity)', () => {
  const legacy = loadVariant('legacy');
  const resurrected = loadVariant('resurrected');
  for (const v of [legacy, resurrected]) {
    v.press('value', '1');
    v.press('operator', '\u00f7');
    v.press('value', '0');
    v.press('command', '=');
  }
  assert.equal(legacy.display.parentNode.classes.has('error'), false);
  assert.equal(legacy.display.text, '\u221e');
  assert.equal(resurrected.snapshot(), legacy.snapshot());
});

test('6 divided by 3 gives 2 on both versions', () => {
  const legacy = loadVariant('legacy');
  const resurrected = loadVariant('resurrected');
  for (const v of [legacy, resurrected]) {
    v.press('value', '6');
    v.press('operator', '\u00f7');
    v.press('value', '3');
    v.press('command', '=');
  }
  assert.equal(legacy.display.text, '2');
  assert.equal(resurrected.snapshot(), legacy.snapshot());
});

test('an error (0 / 0) flashes on both versions and clears when the timer fires', () => {
  const legacy = loadVariant('legacy');
  const resurrected = loadVariant('resurrected');
  for (const v of [legacy, resurrected]) {
    v.press('value', '0');
    v.press('operator', '\u00f7');
    v.press('value', '0');
    v.press('command', '=');
  }
  assert.equal(legacy.display.parentNode.classes.has('error'), true);
  assert.equal(resurrected.snapshot(), legacy.snapshot());
  legacy.flushTimers();
  resurrected.flushTimers();
  assert.equal(legacy.display.parentNode.classes.has('error'), false);
  assert.equal(resurrected.snapshot(), legacy.snapshot());
});

// The display line the tool left alone (`display.innerHTML = outval`, flagged as
// "dynamic-value-needs-review"). If it had been rewritten to textContent, markup
// in the value would show as raw text. Keys only produce plain text, so this is
// the one scenario that tells the two apart.
test('markup in the stack is still interpreted as markup on both versions', () => {
  const legacy = loadVariant('legacy');
  const resurrected = loadVariant('resurrected');
  for (const v of [legacy, resurrected]) {
    v.Calculator.stack = ['<b>1</b>', '&amp;'];
    v.Calculator.updateDisplay();
  }
  assert.equal(legacy.display.html, '<b>1</b>&amp;');
  assert.equal(legacy.display.text, '1&');
  assert.equal(resurrected.snapshot(), legacy.snapshot());
});

test('the empty display (the rewritten innerHTML site) shows 0 on both versions', () => {
  const legacy = loadVariant('legacy');
  const resurrected = loadVariant('resurrected');
  assert.equal(legacy.display.text, '0');
  assert.equal(resurrected.display.text, '0');
  assert.equal(resurrected.snapshot(), legacy.snapshot());
});