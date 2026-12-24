'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function makeMockEnv() {
  const docListeners = {};
  function makeClassList(el) {
    const set = new Set();
    el._classes = set;
    return {
      add(...cs) { cs.forEach(c => String(c).split(/\s+/).filter(Boolean).forEach(x => set.add(x))); el.className = [...set].join(' '); },
      remove(...cs) { cs.forEach(c => set.delete(c)); el.className = [...set].join(' '); },
      contains(c) { return set.has(c); },
      toggle(c, force) {
        const next = force === undefined ? !set.has(c) : Boolean(force);
        if (next) set.add(c); else set.delete(c);
        el.className = [...set].join(' ');
        return next;
      }
    };
  }
  function makeNode(tag) {
    const listeners = {};
    let clsStr = '';
    const node = {
      tagName: String(tag).toUpperCase(),
      nodeType: 1,
      children: [],
      childNodes: [],
      parentNode: null,
      dataset: {},
      style: {},
      attrs: {},
      textContent: '',
      disabled: false,
      hidden: false,
      type: '',
      id: '',
      offsetWidth: 100,
      ownerDocument: doc,
      get isConnected() {
        let cur = this;
        while (cur) { if (cur._isRoot) return true; cur = cur.parentNode; }
        return false;
      },
      setAttribute(k, v) { node.attrs[k] = String(v); if (k === 'class') { node._classes.clear(); node.classList.add(v); } },
      getAttribute(k) { return Object.hasOwn(node.attrs, k) ? node.attrs[k] : null; },
      append(...xs) {
        for (const x of xs) {
          const ch = typeof x === 'string' ? { nodeType: 3, textContent: x } : x;
          if (ch.nodeType === 1) { ch.parentNode = node; node.children.push(ch); }
          node.childNodes.push(ch);
        }
      },
      appendChild(x) { node.append(x); return x; },
      insertBefore(x, ref) {
        if (x.nodeType === 1) x.parentNode = node;
        const i = node.childNodes.indexOf(ref);
        if (i >= 0) { node.childNodes.splice(i, 0, x); node.children.unshift(x); }
        else node.append(x);
        return x;
      },
      removeChild(x) {
        node.childNodes = node.childNodes.filter(c => c !== x);
        node.children = node.children.filter(c => c !== x);
        if (x && x.parentNode === node) x.parentNode = null;
      },
      replaceChildren(...xs) {
        node.children = []; node.childNodes = [];
        node.append(...xs);
      },
      addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
      removeEventListener(type, fn) { listeners[type] = (listeners[type] || []).filter(f => f !== fn); },
      click() {
        if (node.disabled) return;
        if (typeof node.onclick === 'function') node.onclick();
        for (const fn of (listeners.click || [])) fn({ target: node });
      },
      querySelectorAll(sel) {
        const res = [];
        const walk = n => {
          for (const ch of (n.children || [])) {
            if (matches(ch, sel)) res.push(ch);
            walk(ch);
          }
        };
        walk(node);
        return res;
      },
      querySelector(sel) { return node.querySelectorAll(sel)[0] || null; }
    };
    Object.defineProperty(node, 'className', {
      get() { return clsStr; },
      set(v) { clsStr = String(v || ''); if (node._classes) { node._classes.clear(); clsStr.split(/\s+/).filter(Boolean).forEach(x => node._classes.add(x)); } }
    });
    node.classList = makeClassList(node);
    return node;
  }
  function matches(el, sel) {
    return sel.split(',').some(part => {
      const s = part.trim();
      if (s.startsWith('.')) return el.className.split(/\s+/).includes(s.slice(1));
      const m = /^\[([a-zA-Z0-9_-]+)(?:="([^"]*)")?\]$/.exec(s);
      if (m) {
        const key = m[1];
        if (key.startsWith('data-')) {
          const dk = key.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
          return m[2] === undefined ? Object.hasOwn(el.dataset, dk) : el.dataset[dk] === m[2];
        }
        return m[2] === undefined ? Object.hasOwn(el.attrs, key) : el.attrs[key] === m[2];
      }
      return el.tagName === s.toUpperCase();
    });
  }
  const doc = {
    createElement: makeNode,
    createElementNS: (_, tag) => makeNode(tag),
    addEventListener(t, fn) { (docListeners[t] ||= []).push(fn); },
    removeEventListener(t, fn) { docListeners[t] = (docListeners[t] || []).filter(f => f !== fn); }
  };
  const host = makeNode('div');
  host._isRoot = true;
  return { host, doc };
}

const d1Mod = { exports: {} };
vm.runInNewContext(fs.readFileSync('65_D1_Type1.html', 'utf8'), { module: d1Mod, exports: d1Mod.exports, console }, { filename: '65_D1_Type1.html' });
const D1 = d1Mod.exports;

const tdCtx = { Logger: { log() {} }, SpreadsheetApp: {}, CacheService: {}, console };
vm.runInNewContext(fs.readFileSync('TienDoHocTap.gs', 'utf8'), tdCtx, { filename: 'TienDoHocTap.gs' });

function normClientPictograph(st) {
  if (!st || typeof st !== 'object') return '';
  if (st.answers && typeof st.answers === 'object') {
    return Object.keys(st.answers).sort().map(k => k + ':' + String(st.answers[k]).trim()).join(',');
  }
  return String(st.value ?? st.selected ?? st.answer ?? '').trim();
}

let checks = 0;

// 1. Legacy QA-C.2 fallback
{
  const { host } = makeMockEnv();
  const legPlan = {
    ok: true, caseId: 'legacy_1', data: { a: 8, b: 5, dm: 3, m: 2 },
    slots: ['t1_split1','t1_split2','t1_ten','t1_ans','t1_dm','t1_m'].map(id => ({ id, value: null, role: 'ANSWER_INPUT' }))
  };
  assert.equal(D1.validPublic(legPlan), true);
  const v = D1.mount(host, legPlan, {});
  assert.equal(v.ok, true);
  v.select('t1_split1'); v.input('2');
  assert.equal(v.collect().fields.t1_split1, '2');
  v.reset();
  assert.equal(v.collect().fields.t1_split1, undefined);
  v.destroy();
  checks++;
}

// 2. Security: reject answer-leak payloads
{
  assert.equal(D1.validPublic({ schema: 'D1_MULTI_V1', templateId: 'VISUAL_CLUSTER_EST', data: { mode: 'COUNT_TENS', groups: [{ count: 10 }], options: [10, 20], exact_count: 10 } }), false);
  assert.equal(D1.validPublic({ schema: 'D1_MULTI_V1', templateId: 'HUNDRED_CHART_GRID', data: { cells: [{ r: 0, c: 0, value: 45 }, { r: 0, c: 1, editable: true, id: 'x', value: 46 }] } }), false);
  assert.equal(D1.validPublic({ schema: 'D1_MULTI_V1', templateId: 'NUMBER_LINE_SLOTS', data: { start: 0, end: 5, blanks: [{ id: 'b1', index: 1, value: 1 }] } }), false);
  checks += 3;
}

// 3. DIGIT_CARD_TRAY (leading-zero blocked, unordered set grading)
{
  const { host } = makeMockEnv();
  let lastSt = null, emits = 0;
  const plan = { schema: 'D1_MULTI_V1', templateId: 'DIGIT_CARD_TRAY', variantId: 'D01_15', prompt: 'Ghép thẻ 3, 0, 5', data: { cards: [3, 0, 5], targetLength: 2, allowRepeat: false, forbidLeadingZero: true, maxEntries: 4 } };
  assert.equal(D1.validPublic(plan), true);
  const v = D1.mount(host, plan, { onChange: st => { lastSt = st; emits++; } });
  assert.equal(emits, 0, 'Must NOT emit onChange during initial mount');
  const cardByDigit = d => host.querySelector('[data-digit="' + d + '"]');
  const addBtn = host.querySelector('.d1w-btn-primary');
  cardByDigit(0).click();
  assert.equal(host.querySelector('.d1w-toast').dataset.tone, 'error', 'Leading zero must be rejected');
  for (const [a, b] of [[5,3],[3,0],[5,0],[3,5]]) { cardByDigit(a).click(); cardByDigit(b).click(); addBtn.click(); }
  const val = normClientPictograph(lastSt);
  assert.equal(val, '30,35,50,53');
  assert.equal(tdCtx.tdCheckQuestion_({ type: 'pictograph', answer: '30,35,50,53', visualContract: { publicVariant: { templateId: 'DIGIT_CARD_TRAY' } } }, { interactive: val }), true);
  assert.equal(tdCtx.tdCheckQuestion_({ type: 'pictograph', answer: '30,35,50,53', visualContract: { publicVariant: { templateId: 'DIGIT_CARD_TRAY' } } }, { interactive: '53,30,50,35' }), true);
  v.reset();
  assert.equal(normClientPictograph(lastSt), '');
  v.destroy();
  checks += 2;
}

// 4. HUNDRED_CHART_GRID (cross 45)
{
  const { host } = makeMockEnv();
  let lastSt = null;
  const plan = {
    schema: 'D1_MULTI_V1', templateId: 'HUNDRED_CHART_GRID', variantId: 'D01_05', prompt: 'Điền mảnh bảng 1-100',
    data: {
      cells: [
        { r: 0, c: 1, editable: true, id: 'top' },
        { r: 1, c: 0, editable: true, id: 'left' },
        { r: 1, c: 1, value: 45, anchor: true },
        { r: 1, c: 2, editable: true, id: 'right' },
        { r: 2, c: 1, editable: true, id: 'bottom' }
      ]
    }
  };
  assert.equal(D1.validPublic(plan), true);
  const v = D1.mount(host, plan, { onChange: st => { lastSt = st; } });
  const key = k => host.querySelector('[data-key="' + k + '"]').click();
  const fill = (id, num) => { host.querySelector('[data-slot="' + id + '"]').click(); for (const ch of String(num)) key(ch); };
  fill('top', 35); fill('left', 44); fill('right', 46); fill('bottom', 55);
  const val = normClientPictograph(lastSt);
  assert.equal(val, 'bottom:55,left:44,right:46,top:35');
  assert.equal(tdCtx.tdCheckQuestion_({ type: 'pictograph', answer: 'top:35,bottom:55,left:44,right:46' }, { interactive: val }), true);
  v.destroy();
  checks++;
}

// 5. VISUAL_CLUSTER_EST (ESTIMATE_AND_COUNT with tap-to-count + | tolerance)
{
  const { host } = makeMockEnv();
  let lastSt = null;
  const plan = {
    schema: 'D1_MULTI_V1', templateId: 'VISUAL_CLUSTER_EST', variantId: 'D01_21', prompt: 'Ước lượng rồi đếm',
    data: { mode: 'ESTIMATE_AND_COUNT', objectLabel: 'ngôi sao', icon: 'star', groups: [{ count: 10, circled: true }, { count: 10, circled: true }, { count: 8 }] }
  };
  assert.equal(D1.validPublic(plan), true);
  const v = D1.mount(host, plan, { onChange: st => { lastSt = st; } });
  host.querySelector('[data-item="g0_i0"]').click();
  host.querySelector('[data-item="g0_i1"]').click();
  assert.equal(host.querySelector('[data-item="g0_i1"]').querySelector('.d1w-count-badge').textContent, '2');
  const key = k => host.querySelector('[data-key="' + k + '"]').click();
  host.querySelector('[data-slot="tens"]').click(); key('2');
  host.querySelector('[data-slot="exact"]').click(); key('2'); key('8');
  const val2 = normClientPictograph(lastSt);
  assert.equal(tdCtx.tdCheckQuestion_({ type: 'pictograph', answer: 'exact:28,tens:2|3' }, { interactive: val2 }), true);
  host.querySelector('[data-slot="tens"]').click(); key('CLR'); key('3');
  const val3 = normClientPictograph(lastSt);
  assert.equal(tdCtx.tdCheckQuestion_({ type: 'pictograph', answer: 'exact:28,tens:2|3' }, { interactive: val3 }), true);
  assert.equal(tdCtx.tdCheckQuestion_({ type: 'pictograph', answer: 'exact:28,tens:2|3' }, { interactive: 'exact:28,tens:4' }), false);
  v.destroy();
  checks++;
}

// 6. NUMBER_LINE_SLOTS (43 -> 49, blanks 44, 46, 48)
{
  const { host } = makeMockEnv();
  let lastSt = null;
  const plan = {
    schema: 'D1_MULTI_V1', templateId: 'NUMBER_LINE_SLOTS', variantId: 'D02_NL', prompt: 'Điền số vào tia số',
    data: { start: 43, end: 49, step: 1, blanks: [{ id: 'b1', index: 1 }, { id: 'b2', index: 3 }, { id: 'b3', index: 5 }] }
  };
  assert.equal(D1.validPublic(plan), true);
  const v = D1.mount(host, plan, { onChange: st => { lastSt = st; } });
  const key = k => host.querySelector('[data-key="' + k + '"]').click();
  const fill = (id, num) => { host.querySelector('[data-slot="' + id + '"]').click(); for (const ch of String(num)) key(ch); };
  fill('b1', 44); fill('b2', 46); fill('b3', 48);
  const val = normClientPictograph(lastSt);
  assert.equal(val, 'b1:44,b2:46,b3:48');
  assert.equal(tdCtx.tdCheckQuestion_({ type: 'pictograph', answer: 'b1:44,b2:46,b3:48' }, { interactive: val }), true);
  v.destroy();
  checks++;
}

// 7. 83_Visual_Orchestrator DIRECT wiring + D1_MULTI_V1 CSS check
{
  const o83 = fs.readFileSync('83_Visual_Orchestrator.html', 'utf8');
  assert.ok(o83.includes('view._host=host;') && o83.includes('host._g74View=view;') && o83.includes("new CustomEvent('g74:change'"), '83 DIRECT branch must wire onChange & _g74View');
  const css82 = fs.readFileSync('82_CSS_OrchestratorModules.html', 'utf8');
  const idx = css82.indexOf('/* === D1_MULTI_V1 STAGE 1 === */');
  assert.ok(idx >= 0, '82 CSS must contain D1_MULTI_V1 block');
  assert.equal((css82.slice(idx).match(/!important/gi) || []).length, 0, 'D1_MULTI_V1 CSS must have 0 !important');
  checks++;
}

console.log('D1_MULTI_TEMPLATE_STAGE1_PASS checks=' + checks);
