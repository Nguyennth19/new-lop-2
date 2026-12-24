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
      replaceChildren(...xs) { node.children = []; node.childNodes = []; node.append(...xs); },
      addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
      removeEventListener(type, fn) { listeners[type] = (listeners[type] || []).filter(f => f !== fn); },
      click() {
        if (node.disabled) return;
        if (typeof node.onclick === 'function') node.onclick();
        for (const fn of (listeners.click || [])) fn({ target: node });
      },
      querySelectorAll(sel) {
        const res = [];
        const walk = n => { for (const ch of (n.children || [])) { if (matches(ch, sel)) res.push(ch); walk(ch); } };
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
    removeEventListener(t, fn) { docListeners[t] = (docListeners[t] || []).filter(f => f !== fn); },
    dispatchKey(key) {
      for (const fn of (docListeners.keydown || [])) fn({ key, target: null, preventDefault() {} });
    }
  };
  const makeHost = () => { const h = makeNode('div'); h._isRoot = true; return h; };
  return { host: makeHost(), makeHost, doc };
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
  const legPlan = { ok: true, caseId: 'legacy_1', data: { a: 8, b: 5, dm: 3, m: 2 }, slots: ['t1_split1','t1_split2','t1_ten','t1_ans','t1_dm','t1_m'].map(id => ({ id, value: null, role: 'ANSWER_INPUT' })) };
  assert.equal(D1.validPublic(legPlan), true);
  const v = D1.mount(host, legPlan, {});
  assert.equal(v.ok, true);
  v.select('t1_split1'); v.input('2');
  assert.equal(v.collect().fields.t1_split1, '2');
  v.destroy(); checks++;
}

// 2. Security & Boundary Guards
{
  assert.equal(D1.validPublic({ schema: 'D1_MULTI_V1', templateId: 'BASE_TEN_CANVAS', data: { mode: 'MODEL_TO_NUMBER', thousands: 1, hundreds: 9, tens: 9, ones: 9 } }), false);
  assert.equal(D1.validPublic({ schema: 'D1_MULTI_V1', templateId: 'EXPANDED_BUILDER', data: { mode: 'COMPOSE_SUM', terms: [400, 0, 8] } }), false);
  assert.equal(D1.validPublic({ schema: 'D1_MULTI_V1', templateId: 'PACKAGING_SCENE', data: { direction: 'TOTAL_TO_PACKAGES', totalValue: 317, units: { u100: { label: 'hòm', count: 3 }, u10: { label: 'túi' }, u1: { label: 'đồng' } } } }), false);
  assert.equal(D1.validPublic({ schema: 'D1_MULTI_V1', templateId: 'CLUE_MAZE_STEPPER', data: { valid_path_ids: ['a'], steps: [{ id: 's1', clue: 'c', choices: [{ id: 'a', value: 1 }, { id: 'b', value: 2 }] }, { id: 's2', clue: 'c', choices: [{ id: 'a', value: 1 }, { id: 'b', value: 2 }] }] } }), false);
  checks += 4;
}

// 3. Stage 1 widgets: NO inline numpad + Shared keydown isolation + ArrowRight navigation
{
  const { makeHost, doc } = makeMockEnv();
  const h1 = makeHost(), h2 = makeHost();
  let s1 = null, s2 = null;
  const v1 = D1.mount(h1, { schema: 'D1_MULTI_V1', templateId: 'NUMBER_LINE_SLOTS', data: { start: 0, end: 10, blanks: [{ id: 'b1', tick: 4 }, { id: 'b2', tick: 7 }] } }, { onChange: x => s1 = x });
  const v2 = D1.mount(h2, { schema: 'D1_MULTI_V1', templateId: 'HUNDRED_CHART_GRID', data: { cells: [{ r: 0, c: 1, editable: true, id: 'top' }, { r: 1, c: 1, value: 45, anchor: true }] } }, { onChange: x => s2 = x });
  assert.equal(h1.querySelector('.d1w-numpad'), null, 'Inline numpad must be removed');
  assert.equal(h1.querySelector('[data-slot="b1"]').dataset.d1Keypad, '1');
  h1.querySelector('[data-slot="b1"]').click();
  doc.dispatchKey('4'); doc.dispatchKey('ArrowRight'); doc.dispatchKey('7');
  assert.equal(normClientPictograph(s1), 'b1:4,b2:7');
  assert.equal(s2, null, 'Typing in widget 1 must NOT leak into widget 2');
  h2.querySelector('[data-slot="top"]').click();
  v2.inputKey('3'); v2.inputKey('5');
  assert.equal(normClientPictograph(s2), 'top:35');
  v1.destroy(); v2.destroy(); checks += 2;
}

// 4. Stage 2 - BASE_TEN_CANVAS (both modes)
{
  const { host } = makeMockEnv();
  let st = null;
  const v = D1.mount(host, { schema: 'D1_MULTI_V1', templateId: 'BASE_TEN_CANVAS', data: { mode: 'MODEL_TO_NUMBER', hundreds: 3, tens: 0, ones: 5 } }, { onChange: x => st = x });
  v.inputKey('3'); v.inputKey('0'); v.inputKey('5');
  assert.equal(tdCtx.tdCheckQuestion_({ type: 'pictograph', answer: '305' }, { interactive: normClientPictograph(st) }), true);
  v.destroy();

  const { host: host2 } = makeMockEnv();
  let st2 = null;
  const v2 = D1.mount(host2, { schema: 'D1_MULTI_V1', templateId: 'BASE_TEN_CANVAS', data: { mode: 'NUMBER_TO_MODEL', targetNumber: 204 } }, { onChange: x => st2 = x });
  host2.querySelector('[data-step="h:+"]').click(); host2.querySelector('[data-step="h:+"]').click();
  for (let i = 0; i < 4; i++) host2.querySelector('[data-step="o:+"]').click();
  assert.equal(tdCtx.tdCheckQuestion_({ type: 'pictograph', answer: 'h:2,o:4,t:0' }, { interactive: normClientPictograph(st2) }), true);
  v2.destroy(); checks += 2;
}

// 5. Stage 2 - EXPANDED_BUILDER (EXPAND_SLOTS + COMPOSE_SUM + COMPARE_SUM)
{
  const { host } = makeMockEnv();
  let st = null;
  const v = D1.mount(host, {
    schema: 'D1_MULTI_V1', templateId: 'EXPANDED_BUILDER',
    data: {
      mode: 'EXPAND_SLOTS', combineRowSum: true,
      rows: [
        { id: 'a', number: 360, slots: [{ id: 'a1' }, { id: 'a2' }] },
        { id: 'b', number: 607, slots: [{ id: 'b1' }, { id: 'b2' }] }
      ]
    }
  }, { onChange: x => st = x });
  const fill = (id, num) => { host.querySelector('[data-slot="' + id + '"]').click(); for (const c of String(num)) v.inputKey(c); };
  fill('a1', 60); fill('a2', 300); fill('b1', 600); fill('b2', 7);
  assert.equal(tdCtx.tdCheckQuestion_({ type: 'pictograph', answer: 'a:300+60,b:600+7' }, { interactive: normClientPictograph(st) }), true);
  v.destroy();

  const { host: hC } = makeMockEnv();
  let stC = null;
  const vC = D1.mount(hC, { schema: 'D1_MULTI_V1', templateId: 'EXPANDED_BUILDER', data: { mode: 'COMPARE_SUM', leftExpr: '600 + 7', rightExpr: '670' } }, { onChange: x => stC = x });
  hC.querySelector('[data-sign="<"]').click();
  assert.equal(tdCtx.tdCheckQuestion_({ type: 'pictograph', answer: '<' }, { interactive: normClientPictograph(stC) }), true);
  vC.destroy(); checks += 2;
}

// 6. Stage 2 - PLACE_VALUE_BOARD (numeric + Vietnamese word-chip assembly + alias grading)
{
  const { host } = makeMockEnv();
  let st = null;
  const v = D1.mount(host, {
    schema: 'D1_MULTI_V1', templateId: 'PLACE_VALUE_BOARD',
    data: {
      columns: ['HUNDREDS', 'TENS', 'ONES', 'NUMBER', 'WORDS_VI'],
      rows: [{ HUNDREDS: 8, TENS: 0, ONES: 3, NUMBER: { id: 'r0_n', editable: true }, WORDS_VI: { id: 'r0_w', editable: true, choices: ['tám trăm', 'linh', 'ba', 'mười'] } }]
    }
  }, { onChange: x => st = x });
  host.querySelector('[data-slot="r0_n"]').click(); v.inputKey('8'); v.inputKey('0'); v.inputKey('3');
  host.querySelector('[data-word-token="tám trăm"]').click();
  host.querySelector('[data-word-token="linh"]').click();
  host.querySelector('[data-word-token="ba"]').click();
  assert.equal(tdCtx.tdCheckQuestion_({ type: 'pictograph', answer: 'r0_n:803,r0_w:tám trăm linh ba|tám trăm lẻ ba' }, { interactive: normClientPictograph(st) }), true);
  v.destroy(); checks++;
}

// 7. Stage 2 - PACKAGING_SCENE & CLUE_MAZE_STEPPER
{
  const { host } = makeMockEnv();
  let st = null;
  const v = D1.mount(host, {
    schema: 'D1_MULTI_V1', templateId: 'PACKAGING_SCENE',
    data: { direction: 'TOTAL_TO_PACKAGES', totalValue: 317, units: { u100: { label: 'hòm' }, u10: { label: 'túi' }, u1: { label: 'đồng vàng' } } }
  }, { onChange: x => st = x });
  host.querySelector('[data-slot="c100"]').click(); v.inputKey('3'); v.inputKey('NEXT'); v.inputKey('1'); v.inputKey('NEXT'); v.inputKey('7');
  assert.equal(tdCtx.tdCheckQuestion_({ type: 'pictograph', answer: 'c1:7,c10:1,c100:3' }, { interactive: normClientPictograph(st) }), true);
  v.destroy();

  const { host: hM } = makeMockEnv();
  let stM = null;
  const vM = D1.mount(hM, {
    schema: 'D1_MULTI_V1', templateId: 'CLUE_MAZE_STEPPER',
    data: {
      startLabel: 'Chuột', goalLabel: 'Pho mát',
      steps: [
        { id: 's1', clue: '5 trăm, 4 chục, 0 đơn vị', choices: [{ id: 'a', value: 540 }, { id: 'b', value: 504 }] },
        { id: 's2', clue: 'Số tròn trăm', choices: [{ id: 'c', value: 700 }, { id: 'd', value: 710 }] },
        { id: 's3', clue: '8 trăm, 0 chục, 9 đơn vị', choices: [{ id: 'e', value: 809 }, { id: 'f', value: 890 }] }
      ]
    }
  }, { onChange: x => stM = x });
  hM.querySelector('[data-choice-val="540"]').click();
  hM.querySelector('[data-choice-val="700"]').click();
  hM.querySelector('[data-choice-val="809"]').click();
  assert.equal(tdCtx.tdCheckQuestion_({ type: 'pictograph', answer: '540,700,809' }, { interactive: normClientPictograph(stM) }), true);
  vM.destroy(); checks += 2;
}

// 8. 83_Visual_Orchestrator shared #mlDock bridge + 82 CSS 0 !important in V2 block
{
  const o83 = fs.readFileSync('83_Visual_Orchestrator.html', 'utf8');
  assert.ok(o83.includes('[data-d1-keypad="1"]') && o83.includes('_d1ActiveHost') && o83.includes('inputKey('), '83 must bridge #mlDock to D1 inputKey');
  const css82 = fs.readFileSync('82_CSS_OrchestratorModules.html', 'utf8');
  const idx = css82.indexOf('/* === D1_MULTI_V2 STAGE 2 === */');
  assert.ok(idx >= 0, '82 CSS must contain Stage 2 block');
  assert.equal((css82.slice(idx).match(/!important/gi) || []).length, 0, 'Stage 2 CSS must have 0 !important');
  checks++;
}

console.log('D1_MULTI_TEMPLATE_STAGE2_PASS templates=' + D1.templates.length + ' checks=' + checks);
