/* File: qa/be-hoc-d1/test_d1_stage3b.cjs
 * Regression test cho Dot 3B (6 widget D1_MULTI_V1 - 33 bien the)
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

function makeMockDoc() {
  const doc = {
    addEventListener() {},
    createElement(tag) { return makeNode(tag, doc); },
    createElementNS(_ns, tag) { return makeNode(tag, doc); }
  };
  return doc;
}
function makeNode(tag, doc) {
  const classes = new Set();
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
    classList: {
      add(c) { classes.add(c); },
      remove(c) { classes.delete(c); },
      toggle(c, on) {
        if (on === undefined) { if (classes.has(c)) classes.delete(c); else classes.add(c); }
        else if (on) classes.add(c); else classes.delete(c);
      },
      contains(c) { return classes.has(c); }
    },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return this.attrs[k]; },
    append(...xs) { for (const x of xs) { if (x && typeof x === 'object') { x.parentNode = this; this.childNodes.push(x); } } },
    replaceChildren(...xs) { this.childNodes = []; this.append(...xs); },
    insertBefore(x) { this.append(x); },
    click() { if (typeof this.onclick === 'function') this.onclick(); }
  };
}
function findAll(node, pred, out = []) {
  if (!node || typeof node !== 'object') return out;
  if (pred(node)) out.push(node);
  for (const ch of (node.childNodes || [])) findAll(ch, pred, out);
  return out;
}

const STAGE3B_TEMPLATES = new Set([
  'TF_STATEMENT_MATRIX',
  'MULTI_SELECT_QUIZ_BOARD',
  'COLOR_CLASSIFY_BOARD',
  'VERTICAL_AUDIT_BOARD',
  'RELATION_DIAGRAM_BOARD',
  'WORD_SEMANTIC_ROLE_LAB'
]);

const { specs, variantIndex } = loadAllSpecs();
const all33 = [];
for (const spec of specs) {
  for (const v of (spec.variants || [])) {
    if (STAGE3B_TEMPLATES.has(v.renderer_routing && v.renderer_routing.template_id)) {
      all33.push({ spec, variant: v });
    }
  }
}
assert.equal(all33.length, 33, `Ky vong 33 bien the Dot 3B, thuc te co ${all33.length}`);

for (const { variant: v } of all33) {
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
  { id: 'D06_13', lv: 'LV2', sec: 'e2e3b_lv2_s1', title: 'Ma trận Đúng / Sai' },
  { id: 'D06_21', lv: 'LV3', sec: 'e2e3b_lv3_s1', title: 'Phản biện nhiều lựa chọn' },
  { id: 'D07_14', lv: 'LV2', sec: 'e2e3b_lv2_s2', title: 'Tô màu phân loại' },
  { id: 'D03_17', lv: 'LV2', sec: 'e2e3b_lv2_s3', title: 'Kiểm toán đặt tính dọc' },
  { id: 'D05_17', lv: 'LV1', sec: 'e2e3b_lv1_s1', title: 'Sơ đồ mũi tên' },
  { id: 'D11_05', lv: 'LV2', sec: 'e2e3b_lv2_s4', title: 'Phân vai lời văn' }
];

const sections = e2eSamples.map(s => ({ section_id: s.sec, section_title: s.title }));
const questions = e2eSamples.map((s, idx) => {
  const entry = variantIndex.get(s.id);
  assert.ok(entry, `Khong tim thay ${s.id}`);
  return buildAuthoringQuestion(entry.spec, entry.variant, {
    lessonId: 'toan_stage3b_e2e',
    level: s.lv,
    sectionId: s.sec,
    order: idx + 1
  });
});

const compiled = compileLesson({
  lesson_id: 'toan_stage3b_e2e',
  title: 'Stage 3B E2E Dry-Run',
  sections,
  questions
});

assert.equal(compiled.rows.length, 6);
assert.equal(compiled.renderer_policies.length, 6, 'Moi template D1 phai co policy rieng theo skillId');

for (const row of compiled.rows) {
  assert.equal(row.renderer_id, 'D1');
  assert.equal(row.type, 'pictograph');
  const pv = JSON.parse(row.public_variant_json);
  assert.equal(D1.validPublic(pv), true, `Gate 4 validPublic FAIL tai ${row.question_id}`);
  const doc = makeMockDoc();
  const host = makeNode('div', doc);
  const view = D1.mount(host, pv);
  assert.equal(view.ok, true, `E2E mount FAIL tai ${row.question_id}`);
  if (row.question_id.includes('d03_17')) {
    findAll(host, n => n.dataset && n.dataset.cardId === 'B')[0].click();
    assert.equal(view.getUserInput().value, 'B');
  }
  if (row.question_id.includes('d06_13')) {
    const btn = findAll(host, n => n.dataset && n.dataset.slot === 'a' && n.dataset.code === 'S')[0];
    btn.click();
    assert.equal(view.getUserInput().answers.a, 'S');
  }
  view.destroy();
}

console.log('D1_STAGE3B_PASS: 33/33 variants validPublic+ZeroLeak+mount | 6/6 E2E Bridge->Compiler->Gate4->Mount');
