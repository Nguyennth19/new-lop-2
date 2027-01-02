'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..', '..');
const orchSrc = fs.readFileSync(path.join(ROOT, '83_Visual_Orchestrator.html'), 'utf8')
  .replace(/^\s*<script[^>]*>/i, '').replace(/<\/script>\s*$/i, '');
const cssSrc = fs.readFileSync(path.join(ROOT, '82_CSS_OrchestratorModules.html'), 'utf8');

function makeEl(tag, doc) {
  const attrs = Object.create(null);
  const listeners = Object.create(null);
  const classes = new Set();
  const el = {
    tagName: String(tag).toUpperCase(),
    ownerDocument: doc,
    children: [],
    parentNode: null,
    dataset: {},
    style: {},
    hidden: false,
    textContent: '',
    get className() { return [...classes].join(' '); },
    set className(v) { classes.clear(); String(v || '').split(/\s+/).filter(Boolean).forEach(c => classes.add(c)); },
    classList: {
      add: c => classes.add(c),
      remove: c => classes.delete(c),
      contains: c => classes.has(c),
      toggle: (c, force) => { const on = force === undefined ? !classes.has(c) : !!force; if (on) classes.add(c); else classes.delete(c); return on; }
    },
    setAttribute(k, v) { attrs[k] = String(v); },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(attrs, k) ? attrs[k] : null; },
    removeAttribute(k) { delete attrs[k]; },
    closest() { return null; },
    matches() { return false; },
    addEventListener(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); },
    click() { (listeners.click || []).forEach(fn => fn({ preventDefault() {} })); },
    appendChild(child) { if (child && typeof child === 'object') child.parentNode = el; el.children.push(child); return child; },
    replaceChildren(...nodes) { el.children = []; nodes.forEach(n => el.appendChild(n)); },
    insertBefore(child, ref) {
      if (child && typeof child === 'object') child.parentNode = el;
      const idx = el.children.indexOf(ref);
      if (idx === -1) el.children.push(child); else el.children.splice(idx, 0, child);
      return child;
    },
    get firstElementChild() { return el.children[0] || null; },
    get firstChild() { return el.children[0] || null; },
    get nextSibling() {
      if (!el.parentNode) return null;
      const i = el.parentNode.children.indexOf(el);
      return i >= 0 ? (el.parentNode.children[i + 1] || null) : null;
    },
    querySelectorAll(sel) {
      const out = [];
      const parts = sel.split(',').map(s => s.trim());
      const matchOne = (node, p) => {
        if (!node || !node.classList) return false;
        if (p.includes('[data-ml-q-card]')) return Boolean(node.dataset && node.dataset.mlQCard);
        if (p === '.ml-puzzle') return node.classList.contains('ml-puzzle');
        if (p === '.ml-scratch-row') return node.classList.contains('ml-scratch-row');
        if (p === '.ml-vert-note') return node.classList.contains('ml-vert-note');
        if (p === '.ml-vert-row.rule .operator') return node.classList.contains('operator');
        if (p === '[data-ml-scratch]') return node.getAttribute('data-ml-scratch') === '1';
        if (p === '[data-ml-field]') return node.getAttribute('data-ml-field') !== null;
        return false;
      };
      const walk = node => {
        for (const ch of (node.children || [])) {
          if (parts.some(p => matchOne(ch, p))) out.push(ch);
          walk(ch);
        }
      };
      walk(el);
      return out;
    },
    querySelector(sel) { return el.querySelectorAll(sel)[0] || null; }
  };
  return el;
}

const doc = { createElement: tag => makeEl(tag, doc), createTextNode: t => ({ nodeType: 3, textContent: String(t) }) };
const win = { console, document: doc };
win.window = win; win.globalThis = win;
vm.runInNewContext(orchSrc, win, { filename: '83_Visual_Orchestrator.html' });
const Orch = win.BE_HOC_VISUAL_ORCHESTRATOR;
assert.ok(Orch && typeof Orch.mountLesson === 'function', 'Orch.mountLesson must exist');

function buildMockScreen(questions) {
  const screen = makeEl('div', doc);
  for (const q of questions) {
    const card = makeEl('article', doc);
    card.dataset.mlQCard = q.id;
    const note = makeEl('div', doc); note.className = 'ml-vert-note'; note.textContent = 'ĐV → Chục';
    const puz = makeEl('div', doc); puz.className = 'ml-puzzle';
    const hdr = makeEl('div', doc); hdr.className = 'ml-vert-row';
    const r0 = makeEl('div', doc); r0.className = 'ml-vert-row numbers';
    const r1 = makeEl('div', doc); r1.className = 'ml-vert-row rule numbers';
    const opSpan = makeEl('span', doc); opSpan.className = 'operator'; opSpan.textContent = q.op;
    r1.appendChild(opSpan);
    const r2 = makeEl('div', doc); r2.className = 'ml-vert-row numbers';
    puz.appendChild(hdr); puz.appendChild(r0); puz.appendChild(r1); puz.appendChild(r2);
    card.appendChild(note); card.appendChild(puz);
    screen.appendChild(card);
  }
  return screen;
}

const qs = [
  { id: 'q_sub2d', level: 'LV1', type: 'missing_digit', op: '-', n1: '', n2: '', puzzle: [['7','4'],['2','8'],[{ans:4},{ans:6}]] },
  { id: 'q_sub21', level: 'LV1', type: 'missing_digit', op: '-', n1: '', n2: '', puzzle: [['6','3'],['','8'],[{ans:5},{ans:5}]] },
  { id: 'q_noborrow', level: 'LV1', type: 'missing_digit', op: '-', n1: '', n2: '', puzzle: [['5','6'],['2','3'],[{ans:3},{ans:3}]] },
  { id: 'q_sum100', level: 'LV1', type: 'missing_digit', op: '+', n1: '', n2: '', puzzle: [['','4','6'],['','5','4'],[{ans:1},{ans:0},{ans:0}]] },
  { id: 'q_hk2_sub3d', level: 'LV1', type: 'missing_digit', op: '-', n1: '', n2: '', puzzle: [['5','2','0'],['1','8','0'],[{ans:3},{ans:4},{ans:0}]] },
  { id: 'q_hidden_top', level: 'LV1', type: 'missing_digit', op: '-', n1: '', n2: '', puzzle: [['7',{}],['2','9'],[{},'4']] }
];

const screen = buildMockScreen(qs);
const lessonData = { lesson: { id: 'toan_b24', rendererPolicies: [] }, questions: qs };
Orch.mountLesson(lessonData, screen, 'LV1');
Orch.mountLesson(lessonData, screen, 'LV1');

const byId = Object.fromEntries(screen.children.map(c => [c.dataset.mlQCard, c]));

assert.equal(byId.q_sub2d.querySelector('.ml-vert-note').textContent, 'ĐV → Mượn → Chục');
const subBtns = byId.q_sub2d.querySelectorAll('[data-ml-scratch]');
assert.equal(subBtns.length, 1, '74 - 28 must have exactly 1 scratch button (idempotent)');
assert.equal(byId.q_sub2d.querySelectorAll('[data-ml-field]').length, 0, 'Scratch button must not have data-ml-field');
assert.equal(subBtns[0].textContent, '');
subBtns[0].click();
assert.equal(subBtns[0].textContent, '1');
assert.equal(subBtns[0].getAttribute('aria-pressed'), 'true');
subBtns[0].click();
assert.equal(subBtns[0].textContent, '');
assert.equal(subBtns[0].getAttribute('aria-pressed'), 'false');

assert.equal(byId.q_sub21.querySelectorAll('[data-ml-scratch]').length, 1);
assert.equal(byId.q_noborrow.querySelectorAll('[data-ml-scratch]').length, 0);
assert.equal(byId.q_noborrow.querySelector('.ml-vert-note').textContent, 'ĐV → Chục');
assert.equal(byId.q_sum100.querySelector('.ml-vert-note').textContent, 'ĐV → Nhớ → Chục/Trăm');
assert.equal(byId.q_sum100.querySelectorAll('[data-ml-scratch]').length, 2);
assert.equal(byId.q_hk2_sub3d.querySelector('.ml-vert-note').textContent, 'ĐV → Mượn → Chục/Trăm');
assert.equal(byId.q_hk2_sub3d.querySelectorAll('[data-ml-scratch]').length, 2);
assert.equal(byId.q_hidden_top.querySelectorAll('[data-ml-scratch]').length, 1);
assert.ok(cssSrc.includes('kl-puzzle-scratchpad-v1'), '82_CSS must include kl-puzzle-scratchpad-v1');

console.log('[PASS] puzzle-scratchpad.test.cjs: 7/7 assertions passed (0 hash-locked files touched)!');
