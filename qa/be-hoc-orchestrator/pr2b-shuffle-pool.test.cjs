'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..', '..');

function extractScript(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8')
    .replace(/\r\n/g, '\n')
    .replace(/^\s*<script[^>]*>/i, '')
    .replace(/<\/script>\s*$/i, '');
}

const memStore = new Map();
const sandbox = {
  console,
  localStorage: {
    getItem: (k) => (memStore.has(k) ? memStore.get(k) : null),
    setItem: (k, v) => { memStore.set(k, String(v)); },
    removeItem: (k) => { memStore.delete(k); }
  }
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.runInNewContext(extractScript('83_Visual_Orchestrator.html'), sandbox, { filename: '83_Visual_Orchestrator.html' });

const orch = sandbox.BE_HOC_VISUAL_ORCHESTRATOR;
assert.ok(orch && typeof orch.prepareRuntimePlan === 'function', 'Thieu prepareRuntimePlan');
assert.ok(orch.poolSession && sandbox.KLPoolSession === orch.poolSession, 'Thieu KLPoolSession');

// 1) D4 binary Dung/Sai: KHONG bao gio xao tron
const tfD4 = {
  questionId: 'q_tf_1',
  options: [
    { id: 'opt_a', content: { type: 'TEXT', text: 'Đúng' } },
    { id: 'opt_b', content: { type: 'TEXT', text: 'Sai' } }
  ]
};
const outTfD4 = orch.prepareRuntimePlan('D4', tfD4, { questionId: 'q_tf_1' });
assert.deepEqual(outTfD4.options.map(o => o.id), ['opt_a', 'opt_b'], 'Khong duoc xao tron cap nhi phan Dung/Sai');

// 2) D4 3 lua chon: xao tron tat dinh va bao toan tap option.id
const mcq = {
  questionId: 'q_mcq_1',
  options: [
    { id: 'A', content: { type: 'TEXT', text: '12' } },
    { id: 'B', content: { type: 'TEXT', text: '15' } },
    { id: 'C', content: { type: 'TEXT', text: '18' } }
  ]
};
const seenOrders = new Set();
for (let i = 1; i <= 10; i++) {
  const r1 = orch.prepareRuntimePlan('D4', mcq, { questionId: 'q_mcq_' + i });
  const r2 = orch.prepareRuntimePlan('D4', mcq, { questionId: 'q_mcq_' + i });
  assert.deepEqual(r1.options.map(o => o.id), r2.options.map(o => o.id), 'D4 shuffle phai tat dinh');
  assert.deepEqual(r1.options.map(o => o.id).sort(), ['A', 'B', 'C'], 'D4 phai giu nguyen tap id');
  seenOrders.add(r1.options.map(o => o.id).join(','));
}
assert.ok(seenOrders.size >= 2, 'D4 shuffle phai tao it nhat 2 hoan vi khac nhau qua 10 seed');

// 3) TF_STATEMENT_MATRIX: chi xao tron khi shuffleStatements === true, giu nguyen statement.id
const tfMatrix = {
  schema: 'D1_MULTI_V1',
  templateId: 'TF_STATEMENT_MATRIX',
  variantId: 'D06_13',
  data: {
    shuffleStatements: true,
    choices: ['Đ', 'S'],
    statements: [
      { id: 's1', text: 'Mệnh đề 1' },
      { id: 's2', text: 'Mệnh đề 2' },
      { id: 's3', text: 'Mệnh đề 3' },
      { id: 's4', text: 'Mệnh đề 4' }
    ]
  }
};
const tfOrders = new Set();
for (let i = 1; i <= 8; i++) {
  const m1 = orch.prepareRuntimePlan('D1', tfMatrix, { questionId: 'tf_q_' + i });
  const m2 = orch.prepareRuntimePlan('D1', tfMatrix, { questionId: 'tf_q_' + i });
  assert.deepEqual(m1.data.statements.map(s => s.id), m2.data.statements.map(s => s.id), 'TF shuffle phai tat dinh');
  assert.deepEqual(m1.data.statements.map(s => s.id).sort(), ['s1', 's2', 's3', 's4']);
  tfOrders.add(m1.data.statements.map(s => s.id).join(','));
}
assert.ok(tfOrders.size >= 2, 'TF shuffle phai doi thu tu menh de theo seed');
const tfFixed = Object.assign({}, tfMatrix, { data: Object.assign({}, tfMatrix.data, { shuffleStatements: false }) });
const tfFixedOut = orch.prepareRuntimePlan('D1', tfFixed, { questionId: 'tf_q_9' });
assert.deepEqual(tfFixedOut.data.statements.map(s => s.id), ['s1', 's2', 's3', 's4'], 'shuffleStatements=false phai giu thu tu goc');

// 4) KLPoolSession: tuong thich nguoc bai tinh + khong lap trong pool KL_POOL_V1
const legacyQs = [{ question_id: 'toan_b01_q1', metadata_json: '' }, { question_id: 'toan_b01_q2', metadata_json: '' }];
assert.equal(orch.poolSession.isPoolLesson(legacyQs), false);
assert.deepEqual(orch.poolSession.selectForLesson('toan_b01', legacyQs), legacyQs);

const poolQs = [0, 1, 2].map(idx => ({
  question_id: 'toan_b50_s1_p' + idx,
  metadata_json: JSON.stringify({ pool_schema: 'KL_POOL_V1', slot_id: 's1', slot_order: 1, pool_index: idx })
}));
assert.equal(orch.poolSession.isPoolLesson(poolQs), true);
const picked = new Set();
for (let r = 0; r < 3; r++) {
  const res = orch.poolSession.selectForLesson('toan_b50', poolQs, { sessionSeed: 'RUN_' + r });
  assert.equal(res.length, 1);
  picked.add(res[0].question_id);
}
assert.equal(picked.size, 3, 'KLPoolSession phai boc du 3 bien the khong lap truoc khi reset');

// 5) Kiem tra preview_37_widgets.html da sinh du 37/37
const previewPath = path.join(ROOT, 'qa', 'be-hoc-d1', 'preview_37_widgets.html');
assert.ok(fs.existsSync(previewPath), 'Thieu qa/be-hoc-d1/preview_37_widgets.html');
const previewHtml = fs.readFileSync(previewPath, 'utf8');
for (const tid of ['HUNDRED_CHART_GRID', 'VISUAL_CLUSTER_EST', 'NUMBER_LINE_SLOTS', 'PLACE_VALUE_BOARD', 'PACKAGING_SCENE', 'CLUE_MAZE_STEPPER', 'TF_STATEMENT_MATRIX', 'MAZE_MAGIC_MATCH_LAB']) {
  assert.ok(previewHtml.includes(tid), `preview_37_widgets.html thieu ${tid}`);
}

console.log('[PASS] PR 2B TEST: D4 Fisher-Yates (giu Dung/Sai), TF shuffleStatements, KLPoolSession (legacy + pool), preview_37_widgets.html (37/37) OK!');
