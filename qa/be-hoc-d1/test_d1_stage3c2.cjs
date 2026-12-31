/* File: qa/be-hoc-d1/test_d1_stage3c2.cjs
 * Regression test cho Dot 3C-2 (8 widget D1_MULTI_V1 cuoi - 34 bien the)
 * + Quet khoa so 37/37 template D1_MULTI_V1 tren toan bo 12 spec
 * + End-to-End pipeline: Spec -> Bridge v1.2 -> Lesson Compiler -> Gate 4 -> Mount.
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const ROOT = path.resolve(__dirname, '..', '..');
const { loadAllSpecs, buildAuthoringQuestion } = require(path.join(ROOT, 'tools', 'spec-to-authoring.cjs'));
const { compileLesson } = require(path.join(ROOT, 'tools', 'lesson-compiler.cjs'));

const d1Src = fs.readFileSync(path.join(ROOT, '65_D1_Type1.html'), 'utf8');
const sandbox = { console };
sandbox.globalThis = sandbox;
sandbox.window = sandbox;
vm.runInNewContext(d1Src, sandbox, { filename: '65_D1_Type1.html' });
const D1 = sandbox.G74Type1C2;
assert.ok(D1 && typeof D1.validPublic === 'function' && typeof D1.mount === 'function', 'Khong nap duoc G74Type1C2');
assert.equal(D1.templates.length, 37, `Ky vong du 37 templates D1_MULTI_V1, thuc te co ${D1.templates.length}`);

function makeMockDoc() {
  const doc = {
    addEventListener() {},
    removeEventListener() {},
    createElement(tag) { return makeNode(tag, doc); },
    createElementNS(_ns, tag) { return makeNode(tag, doc); },
    createTextNode(txt) { return { nodeType: 3, textContent: String(txt ?? '') }; },
    createDocumentFragment() { return makeNode('#fragment', doc); },
    querySelector() { return null; },
    querySelectorAll() { return []; }
  };
  return doc;
}
function makeNode(tag, doc) {
  const classes = new Set();
  const listeners = new Map();
  return {
    tagName: String(tag).toUpperCase(),
    ownerDocument: doc,
    dataset: {},
    attrs: {},
    style: {},
    childNodes: [],
    textContent: '',
    disabled: false,
    isConnected: true,
    get children() { return this.childNodes.filter(c => c && c.tagName); },
    get firstChild() { return this.childNodes[0] || null; },
    get lastChild() { return this.childNodes[this.childNodes.length - 1] || null; },
    classList: {
      add(c) { classes.add(c); },
      remove(c) { classes.delete(c); },
      toggle(c, on) {
        if (on === undefined) { if (classes.has(c)) classes.delete(c); else classes.add(c); }
        else if (on) classes.add(c); else classes.delete(c);
      },
      contains(c) { return classes.has(c); }
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      if (listeners.has(type)) listeners.get(type).delete(fn);
    },
    dispatchEvent(ev) {
      const t = ev && ev.type;
      if (t && listeners.has(t)) for (const fn of listeners.get(t)) fn(ev);
      return true;
    },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return this.attrs[k]; },
    removeAttribute(k) { delete this.attrs[k]; },
    append(...xs) { for (const x of xs) { if (x && typeof x === 'object') { x.parentNode = this; this.childNodes.push(x); } } },
    appendChild(x) { this.append(x); return x; },
    removeChild(x) { const i = this.childNodes.indexOf(x); if (i >= 0) this.childNodes.splice(i, 1); return x; },
    replaceChildren(...xs) { this.childNodes = []; this.append(...xs); },
    insertBefore(x) { this.append(x); return x; },
    focus() {},
    closest() { return null; },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    click() {
      if (typeof this.onclick === 'function') this.onclick({ target: this, currentTarget: this, preventDefault() {} });
      if (listeners.has('click')) for (const fn of listeners.get('click')) fn({ target: this, currentTarget: this, preventDefault() {} });
    }
  };
}
function findAll(node, pred, out = []) {
  if (!node || typeof node !== 'object') return out;
  if (pred(node)) out.push(node);
  for (const ch of (node.childNodes || [])) findAll(ch, pred, out);
  return out;
}

const STAGE3C2_TEMPLATES = new Set([
  'GEOM_CONSTRUCT_TRANSFORM',
  'SHAPE_COUNTING_BOARD',
  'REVERSE_PUZZLE_BOARD',
  'COMBO_SWAP_BOARD',
  'PROBABILITY_EXPERIMENT_LAB',
  'WORD_MULTIMODAL_STUDIO',
  'LOGIC_RIDDLE_STUDIO',
  'MAZE_MAGIC_MATCH_LAB'
]);

const { specs, variantIndex } = loadAllSpecs();
const registeredSet = new Set(D1.templates || []);
const all34 = [];
const coveredTemplates = new Set();

for (const spec of specs) {
  for (const v of (spec.variants || [])) {
    const rr = v.renderer_routing || {};
    if (rr.template_id) {
      coveredTemplates.add(rr.template_id);
      assert.equal(registeredSet.has(rr.template_id), true, `Template ${rr.template_id} chua dang ky trong G74Type1C2.templates`);
    }
    if (STAGE3C2_TEMPLATES.has(rr.template_id)) {
      all34.push({ spec, variant: v });
    }
  }
}

assert.equal(all34.length, 34, `Ky vong 34 bien the Dot 3C-2, thuc te co ${all34.length}`);
assert.equal(coveredTemplates.size, 37, `Ky vong phu du 37 template trong specs, thuc te co ${coveredTemplates.size}`);

for (const { variant: v } of all34) {
  const pv = v.public_payload_example;
  assert.equal(D1.validPublic(pv), true, `validPublic FAIL tai ${v.variant_id}`);
  const leaked = JSON.parse(JSON.stringify(pv));
  leaked.answer = 'LEAK';
  assert.equal(D1.validPublic(leaked), false, `Zero-Leak FAIL tai ${v.variant_id}`);

  const doc = makeMockDoc();
  const host = makeNode('div', doc);
  const view = D1.mount(host, pv);
  assert.equal(view.ok, true, `mount FAIL tai ${v.variant_id}: ${JSON.stringify(view)}`);
  assert.equal(typeof view.getUserInput, 'function');
  view.destroy();
}

const e2eSamples = [
  { id: 'D08_17', lv: 'LV1', sec: 'e2e3c2_lv1_s1', title: 'Đánh dấu điểm trên thước' },
  { id: 'D08_05', lv: 'LV2', sec: 'e2e3c2_lv2_s1', title: 'Đếm đoạn thẳng' },
  { id: 'D12_01', lv: 'LV3', sec: 'e2e3c2_lv3_s1', title: 'Suy luận ngược 2 bước' },
  { id: 'D12_06', lv: 'LV2', sec: 'e2e3c2_lv2_s2', title: 'Chọn 3 thẻ số lập phép tính' },
  { id: 'D10_14', lv: 'LV2', sec: 'e2e3c2_lv2_s3', title: 'Khả năng xảy ra' },
  { id: 'D11_15', lv: 'LV2', sec: 'e2e3c2_lv2_s4', title: 'Giải toán từ tóm tắt' },
  { id: 'D12_15', lv: 'LV3', sec: 'e2e3c2_lv3_s2', title: 'Bảng loại trừ logic' },
  { id: 'D12_13', lv: 'LV3', sec: 'e2e3c2_lv3_s3', title: 'Chuyển 1 que tính' }
];

const sections = e2eSamples.map(s => ({ section_id: s.sec, section_title: s.title }));
const questions = e2eSamples.map((s, idx) => {
  const entry = variantIndex.get(s.id);
  assert.ok(entry, `Khong tim thay ${s.id}`);
  return buildAuthoringQuestion(entry.spec, entry.variant, {
    lessonId: 'toan_stage3c2_e2e',
    level: s.lv,
    sectionId: s.sec,
    order: idx + 1
  });
});

const compiled = compileLesson({
  lesson_id: 'toan_stage3c2_e2e',
  title: 'Stage 3C-2 Final E2E Dry-Run',
  sections,
  questions
});

assert.equal(compiled.rows.length, 8);
assert.equal(compiled.renderer_policies.length, 8, 'Moi template D1 phai co policy rieng theo skillId');

for (const row of compiled.rows) {
  assert.equal(row.renderer_id, 'D1');
  assert.equal(row.type, 'pictograph');
  const pv = JSON.parse(row.public_variant_json);
  assert.equal(D1.validPublic(pv), true, `Gate 4 validPublic FAIL tai ${row.question_id}`);
  const doc = makeMockDoc();
  const host = makeNode('div', doc);
  const view = D1.mount(host, pv);
  assert.equal(view.ok, true, `E2E mount FAIL tai ${row.question_id}`);
  if (row.question_id.includes('d08_17')) {
    findAll(host, n => n.dataset && n.dataset.tick === '9')[0].click();
    assert.equal(view.getUserInput().value, 'tick_b:9');
  }
  if (row.question_id.includes('d12_13')) {
    findAll(host, n => n.dataset && n.dataset.optId === 'OPT_8M4')[0].click();
    assert.equal(view.getUserInput().value, 'OPT_8M4');
  }
  view.destroy();
}

console.log(`D1_STAGE3C2_PASS: 34/34 variants validPublic+ZeroLeak+mount | REGISTRY 37/37 templates | 8/8 E2E Bridge->Compiler->Gate4->Mount`);
