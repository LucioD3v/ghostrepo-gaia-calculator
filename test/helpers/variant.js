// Loads the calculator (parser.js + calculator.js) from `legacy/` or `resurrected/`
// into a fresh node:vm context with a small fake browser, so the SAME driver code
// can run the original and the resurrected version and compare what they do.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/** A display element that models innerHTML (markup) and textContent (text). */
function makeDisplay() {
  const parent = {
    offsetWidth: 300,
    classes: new Set(),
    classList: {
      add(c) { parent.classes.add(c); },
      remove(c) { parent.classes.delete(c); },
    },
  };
  const el = { html: '', text: '', offsetWidth: 100, parentNode: parent, style: {} };
  Object.defineProperty(el, 'innerHTML', {
    get() { return this.html; },
    set(v) {
      const s = String(v);
      this.html = s;
      this.text = s.replace(/<[^>]*>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
    },
  });
  Object.defineProperty(el, 'textContent', {
    get() { return this.text; },
    set(v) {
      const s = String(v);
      this.text = s;
      this.html = s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    },
  });
  return el;
}

/**
 * @param {'legacy'|'resurrected'} dir
 * @returns {{ Calculator: any, display: any, timers: any[], press: Function, snapshot: Function }}
 */
export function loadVariant(dir, rewrite = (code) => code) {
  const display = makeDisplay();
  const timers = [];
  let nextId = 1;
  const listeners = [];

  const ctx = vm.createContext({
    document: {
      querySelector: () => display,
      addEventListener: (type, l) => listeners.push([type, l]),
    },
    window: {
      setTimeout: (fn, ms, ...args) => {
        const id = nextId++;
        timers.push({ id, fn, ms, args, live: true });
        return id;
      },
      clearTimeout: (id) => {
        const t = timers.find((x) => x.id === id);
        if (t) t.live = false;
      },
      addEventListener: () => {},
      removeEventListener: () => {},
    },
    console: { log() {} },
  });

  for (const file of ['parser.js', 'calculator.js']) {
    const code = rewrite(fs.readFileSync(path.join(ROOT, dir, 'js', file), 'utf8'));
    vm.runInContext(code, ctx, { filename: `${dir}/js/${file}` });
  }
  const Calculator = vm.runInContext('Calculator', ctx);
  Calculator.init();

  /** One key press, as the original handles it: a mousedown on a button. */
  function press(type, value) {
    Calculator.handleEvent({ type: 'mousedown', target: { value, dataset: { type } } });
    Calculator.handleEvent({ type: 'mouseup', target: { value, dataset: { type } } });
  }

  /** Everything an observer could see about the calculator right now. */
  function snapshot() {
    return JSON.stringify({
      stack: Array.from(Calculator.stack),
      toClear: Calculator.toClear,
      html: display.html,
      text: display.text,
      style: display.style,
      errorClass: display.parentNode.classes.has('error'),
      pendingTimers: timers.filter((t) => t.live).map((t) => t.ms),
    });
  }

  /** Run every timer that is still pending (the error flash, the held backspace). */
  function flushTimers() {
    for (const t of timers.filter((x) => x.live)) {
      t.live = false;
      t.fn(...t.args);
    }
  }

  return { Calculator, display, timers, press, snapshot, flushTimers };
}

/** Evaluate a formula; return the result, or what was thrown, as plain data. */
export function evaluate(variant, formula) {
  const { Calculator } = variant;
  try {
    return { ok: Calculator.evaluatePostfix(Calculator.infix2postfix(formula)) };
  } catch (e) {
    return { threw: JSON.stringify(e) };
  }
}
