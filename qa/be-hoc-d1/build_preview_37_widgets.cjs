/* File: qa/be-hoc-d1/build_preview_37_widgets.cjs
 * Sinh trang kiem thu truc quan qa/be-hoc-d1/preview_37_widgets.html
 * nap truc tiep 65_D1_Type1.html + 82_CSS_OrchestratorModules.html that cua du an
 * voi du 37/37 template D1_MULTI_V1.
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { loadAllSpecs, buildAuthoringQuestion } = require('../../tools/spec-to-authoring.cjs');
const { compileLesson } = require('../../tools/lesson-compiler.cjs');

const ROOT = path.resolve(__dirname, '..', '..');
const OUT_HTML = path.join(__dirname, 'preview_37_widgets.html');

// Mau chuan schema goc cua 65_D1_Type1.html cho 6 widget loi doi dau (REUSE_D1)
const CORE_REUSE_FALLBACKS = {
  HUNDRED_CHART_GRID: {
    templateId: 'HUNDRED_CHART_GRID',
    groupId: 'D01',
    variantId: 'D01_05',
    strategy: 'REUSE_D1',
    level: 'LV2',
    name: 'Mảnh cắt bảng 1–100 (chữ thập ±1 / ±10)',
    prompt: 'Điền số còn thiếu vào mảnh cắt bảng các số từ 1 đến 100:',
    answerHint: 'c_mid:35,c_bot:45',
    plan: {
      schema: 'D1_MULTI_V1',
      templateId: 'HUNDRED_CHART_GRID',
      variantId: 'D01_05',
      prompt: 'Chạm từng ô ? rồi nhập số thích hợp:',
      data: {
        cells: [
          { r: 2, c: 4, value: 25 },
          { r: 3, c: 3, value: 34 },
          { r: 3, c: 4, editable: true, id: 'c_mid' },
          { r: 3, c: 5, value: 36 },
          { r: 4, c: 4, editable: true, id: 'c_bot' }
        ]
      }
    }
  },
  VISUAL_CLUSTER_EST: {
    templateId: 'VISUAL_CLUSTER_EST',
    groupId: 'D01',
    variantId: 'D01_20',
    strategy: 'REUSE_D1',
    level: 'LV1',
    name: 'Ước lượng theo cụm 10 (COUNT_TENS)',
    prompt: 'Quan sát các hàng máy bay (mỗi hàng khoảng 10 chiếc) và ước lượng có khoảng bao nhiêu chiếc:',
    answerHint: '50',
    plan: {
      schema: 'D1_MULTI_V1',
      templateId: 'VISUAL_CLUSTER_EST',
      variantId: 'D01_20',
      prompt: 'Chạm chọn số tròn chục ước lượng đúng:',
      data: {
        mode: 'COUNT_TENS',
        objectLabel: 'chiếc máy bay',
        groups: [
          { label: 'Hàng 1', count: 10 },
          { label: 'Hàng 2', count: 10 },
          { label: 'Hàng 3', count: 10 },
          { label: 'Hàng 4', count: 10 },
          { label: 'Hàng 5', count: 10 }
        ],
        options: [30, 40, 50, 60]
      }
    }
  },
  NUMBER_LINE_SLOTS: {
    templateId: 'NUMBER_LINE_SLOTS',
    groupId: 'D02',
    variantId: 'D02_01',
    strategy: 'REUSE_D1',
    level: 'LV1',
    name: 'Tia số điền trực tiếp ô ? dưới vạch',
    prompt: 'Quan sát tia số từ 0 đến 10 và điền số thích hợp vào các ô trống:',
    answerHint: 'b1:3,b2:6,b3:9',
    plan: {
      schema: 'D1_MULTI_V1',
      templateId: 'NUMBER_LINE_SLOTS',
      variantId: 'D02_01',
      prompt: 'Chạm từng ô ? trên tia số rồi nhập số:',
      data: {
        start: 0,
        end: 10,
        step: 1,
        blanks: [
          { id: 'b1', tick: 3 },
          { id: 'b2', tick: 6 },
          { id: 'b3', tick: 9 }
        ]
      }
    }
  },
  PLACE_VALUE_BOARD: {
    templateId: 'PLACE_VALUE_BOARD',
    groupId: 'D01',
    variantId: 'D01_06',
    strategy: 'REUSE_D1',
    level: 'LV2',
    name: 'Bảng cấu tạo số Trăm – Chục – Đơn vị',
    prompt: 'Hoàn thành bảng cấu tạo số (Trăm, Chục, Đơn vị, Viết số):',
    answerHint: 'r1_num:345,r2_ten:0',
    plan: {
      schema: 'D1_MULTI_V1',
      templateId: 'PLACE_VALUE_BOARD',
      variantId: 'D01_06',
      prompt: 'Điền số thích hợp vào các ô ? trong bảng:',
      data: {
        columns: ['HUNDREDS', 'TENS', 'ONES', 'NUMBER'],
        rows: [
          { HUNDREDS: 3, TENS: 4, ONES: 5, NUMBER: { editable: true, id: 'r1_num' } },
          { HUNDREDS: 6, TENS: { editable: true, id: 'r2_ten' }, ONES: 2, NUMBER: 602 }
        ]
      }
    }
  },
  PACKAGING_SCENE: {
    templateId: 'PACKAGING_SCENE',
    groupId: 'D01',
    variantId: 'D01_12',
    strategy: 'REUSE_D1',
    level: 'LV2',
    name: 'Đóng gói thập phân 100 – 10 – 1',
    prompt: 'Có 245 chiếc bánh cần đóng vào các hộp 100 chiếc, túi 10 chiếc và bánh lẻ. Điền số lượng mỗi loại:',
    answerHint: 'u100:2,u10:4,u1:5',
    plan: {
      schema: 'D1_MULTI_V1',
      templateId: 'PACKAGING_SCENE',
      variantId: 'D01_12',
      prompt: 'Nhập số hộp 100, túi 10 và chiếc lẻ:',
      data: {
        direction: 'TOTAL_TO_PACKAGES',
        totalValue: 245,
        units: {
          u100: { label: 'Hộp 100' },
          u10: { label: 'Túi 10' },
          u1: { label: 'Bánh lẻ' }
        }
      }
    }
  },
  CLUE_MAZE_STEPPER: {
    templateId: 'CLUE_MAZE_STEPPER',
    groupId: 'D01',
    variantId: 'D01_10',
    strategy: 'REUSE_D1',
    level: 'LV2',
    name: 'Mê cung chỉ dẫn từng chặng',
    prompt: 'Đi theo từng chặng chỉ dẫn để vượt qua mê cung cấu tạo số:',
    answerHint: 'st1:47,st2:60',
    plan: {
      schema: 'D1_MULTI_V1',
      templateId: 'CLUE_MAZE_STEPPER',
      variantId: 'D01_10',
      prompt: 'Chọn đáp án đúng ở từng chặng để đi tiếp:',
      data: {
        steps: [
          {
            id: 'st1',
            clue: 'Chặng 1: Chọn số gồm 4 chục và 7 đơn vị',
            choices: [
              { id: 'c1', value: 47 },
              { id: 'c2', value: 74 },
              { id: 'c3', value: 40 }
            ]
          },
          {
            id: 'st2',
            clue: 'Chặng 2: Chọn số liền sau của 59',
            choices: [
              { id: 'c4', value: 58 },
              { id: 'c5', value: 60 },
              { id: 'c6', value: 61 }
            ]
          }
        ]
      }
    }
  }
};

function stripOuterTag(src, tag) {
  const norm = src.replace(/\r\n/g, '\n');
  const openRe = new RegExp(`^\\s*<${tag}[^>]*>`, 'i');
  const closeRe = new RegExp(`</${tag}>\\s*$`, 'i');
  return norm.replace(openRe, '').replace(closeRe, '');
}

function buildPreview() {
  const d1Raw = fs.readFileSync(path.join(ROOT, '65_D1_Type1.html'), 'utf8');
  const cssRaw = fs.readFileSync(path.join(ROOT, '82_CSS_OrchestratorModules.html'), 'utf8');
  const d1Js = stripOuterTag(d1Raw, 'script');
  const cssBody = stripOuterTag(cssRaw, 'style');

  const sb = { console };
  sb.globalThis = sb;
  sb.window = sb;
  vm.runInNewContext(d1Js, sb, { filename: '65_D1_Type1.html' });
  const D1 = sb.G74Type1C2;
  if (!D1 || !Array.isArray(D1.templates) || D1.templates.length !== 37) {
    throw new Error(`Expected 37 templates in 65_D1_Type1.html, got ${D1 && D1.templates ? D1.templates.length : 0}`);
  }

  const { specs } = loadAllSpecs();
  const sampleByTid = new Map();
  for (const spec of specs) {
    for (const v of (spec.variants || [])) {
      const rr = v.renderer_routing || {};
      const tid = rr.template_id;
      if (!tid || sampleByTid.has(tid)) continue;
      if (rr.strategy !== 'REUSE_D1' && rr.strategy !== 'NEW_D1_WIDGET') continue;
      try {
        const q = buildAuthoringQuestion(spec, v, {
          lessonId: 'toan_preview',
          questionId: `preview_${tid.toLowerCase()}`,
          level: v.level || 'LV2',
          sectionId: 'preview_sec1',
          order: 1
        });
        if (q.template_id === 'TF_STATEMENT_MATRIX' && q.data) {
          q.data.shuffleStatements = true;
        }
        const compiled = compileLesson({
          lesson_id: 'toan_preview',
          title: 'Preview 37 Widgets',
          sections: [{ section_id: 'preview_sec1', section_title: 'Preview' }],
          questions: [q]
        });
        const row = compiled.rows[0];
        const plan = JSON.parse(row.public_variant_json);
        if (!D1.validPublic(plan)) continue;
        sampleByTid.set(tid, {
          templateId: tid,
          groupId: spec.meta.group_id,
          variantId: v.variant_id,
          strategy: rr.strategy,
          level: v.level || 'LV2',
          name: v.name || tid,
          prompt: row.prompt,
          answerHint: row.answer,
          plan
        });
      } catch (_e) {
        // thu bien the tiep theo cung templateId
      }
    }
  }

  for (const [tid, sample] of Object.entries(CORE_REUSE_FALLBACKS)) {
    if (sampleByTid.has(tid)) continue;
    if (!D1.validPublic(sample.plan)) {
      throw new Error(`Fallback sample cho ${tid} khong dat G74Type1C2.validPublic!`);
    }
    sampleByTid.set(tid, sample);
  }

  const missing = D1.templates.filter((t) => !sampleByTid.has(t));
  if (missing.length) {
    throw new Error(`Thieu mau hop le cho cac template: ${missing.join(', ')}`);
  }

  const orderedSamples = D1.templates.map((t, idx) => Object.assign({ index: idx + 1 }, sampleByTid.get(t)));
  const safeJson = JSON.stringify(orderedSamples).replace(/<\/script>/gi, '<\\/script>');

  const html = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>KidLearn D1_MULTI_V1 — Preview 37/37 Real Widgets (65_D1_Type1 + 82_CSS)</title>
  <style>
${cssBody}
    :root { --kl-font-ui: 'Nunito', 'Segoe UI', system-ui, -apple-system, sans-serif; }
    body { font-family: var(--kl-font-ui); background: #f1f5f9; color: #0f172a; margin: 0; padding: 14px; }
    .pv-bar { position: sticky; top: 0; z-index: 40; background: #0f172a; color: #fff; border-radius: 14px; padding: 12px 16px; display: flex; flex-wrap: wrap; gap: 10px; align-items: center; justify-content: space-between; margin-bottom: 16px; box-shadow: 0 6px 20px rgba(15,23,42,.2); }
    .pv-badge { display: inline-block; padding: 4px 12px; border-radius: 999px; font-weight: 800; font-size: 13px; background: #dcfce7; color: #166534; margin-left: 8px; }
    .pv-badge.fail { background: #fee2e2; color: #991b1b; }
    .pv-controls { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    .pv-controls button, .pv-controls select { padding: 7px 12px; border-radius: 8px; border: 1px solid #475569; background: #1e293b; color: #fff; font-weight: 700; font-size: 13px; cursor: pointer; }
    .pv-controls button.active { background: #2563eb; border-color: #60a5fa; }
    .pv-stage { max-width: 920px; margin: 0 auto 90px; display: flex; flex-direction: column; gap: 16px; transition: max-width .2s ease; }
    .pv-stage.mobile-390 { max-width: 390px; border: 3px dashed #3b82f6; border-radius: 18px; padding: 10px; background: #e2e8f0; }
    .pv-card { background: #fff; border: 1.5px solid #cbd5e1; border-radius: 16px; padding: 14px; box-shadow: 0 2px 8px rgba(15,23,42,.06); break-inside: avoid; }
    .pv-head { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px; margin-bottom: 8px; align-items: center; }
    .pv-title { font-weight: 800; font-size: 15px; color: #1e3a8a; }
    .pv-meta { font-family: monospace; font-size: 12px; background: #eff6ff; color: #1e40af; padding: 3px 8px; border-radius: 8px; }
    .pv-prompt { font-size: 14px; font-weight: 700; color: #334155; margin: 4px 0 10px; }
    .pv-host { width: 100%; }
    .pv-io { margin-top: 10px; padding-top: 8px; border-top: 1px dashed #cbd5e1; display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: space-between; font-size: 12px; }
    .pv-state { font-family: monospace; background: #ecfdf5; border: 1px solid #10b981; color: #065f46; padding: 4px 8px; border-radius: 8px; max-width: 100%; overflow-wrap: anywhere; }
    .pv-io button { padding: 5px 10px; border-radius: 8px; border: 1px solid #cbd5e1; background: #f8fafc; font-weight: 700; cursor: pointer; }
    #mlDock { position: fixed; bottom: 12px; right: 12px; z-index: 60; background: #0f172a; color: #fff; padding: 10px; border-radius: 14px; display: none; grid-template-columns: repeat(4, 46px); gap: 6px; box-shadow: 0 10px 28px rgba(0,0,0,.32); }
    #mlDock.open { display: grid; }
    #mlDock button { height: 44px; border-radius: 8px; border: none; background: #334155; color: #fff; font-size: 16px; font-weight: 800; cursor: pointer; }
    #mlDock button.act { background: #2563eb; }
    @media print { .pv-bar, .pv-io, #mlDock { display: none !important; } body { background: #fff; padding: 0; } .pv-stage { max-width: 100% !important; border: none !important; } }
  </style>
</head>
<body>
  <div class="pv-bar">
    <div>
      <strong>KidLearn D1_MULTI_V1 Real Preview</strong>
      <span id="statusBadge" class="pv-badge">Đang kiểm tra...</span>
    </div>
    <div class="pv-controls">
      <select id="groupFilter" aria-label="Lọc theo nhóm spec">
        <option value="ALL">Tất cả 37 widgets</option>
      </select>
      <button id="btnDesktop" class="active">Desktop (920px)</button>
      <button id="btnMobile">Mobile (390px)</button>
      <button id="btnDock">Bật/Tắt #mlDock</button>
      <button id="btnPrint">In thử A4</button>
    </div>
  </div>
  <div id="stage" class="pv-stage"></div>
  <div id="mlDock" aria-label="Bàn phím số #mlDock mô phỏng"></div>

  <script>
${d1Js}
  </script>
  <script>
  (function () {
    'use strict';
    const SAMPLES = ${safeJson};
    const stage = document.getElementById('stage');
    const badge = document.getElementById('statusBadge');
    const groupFilter = document.getElementById('groupFilter');
    const dock = document.getElementById('mlDock');
    let activeView = null;

    // #mlDock keypad (khop dung ma 'BACK' / 'CLR' cua 65_D1_Type1.html)
    const keys = ['7','8','9','⌫','4','5','6','C','1','2','3','0'];
    keys.forEach(k => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = k;
      if (k === '⌫' || k === 'C') b.className = 'act';
      b.addEventListener('click', () => {
        if (!activeView || typeof activeView.inputKey !== 'function') return;
        const mapped = k === '⌫' ? 'BACK' : (k === 'C' ? 'CLR' : k);
        activeView.inputKey(mapped);
      });
      dock.appendChild(b);
    });

    const groups = [...new Set(SAMPLES.map(s => s.groupId))].sort();
    groups.forEach(g => {
      const opt = document.createElement('option');
      opt.value = g;
      opt.textContent = g + ' (' + SAMPLES.filter(s => s.groupId === g).length + ')';
      groupFilter.appendChild(opt);
    });

    function mountCard(sample) {
      const card = document.createElement('section');
      card.className = 'pv-card';
      card.dataset.group = sample.groupId;

      const head = document.createElement('div');
      head.className = 'pv-head';
      const title = document.createElement('div');
      title.className = 'pv-title';
      title.textContent = '#' + sample.index + ' ' + sample.templateId + ' — ' + sample.name;
      const meta = document.createElement('span');
      meta.className = 'pv-meta';
      meta.textContent = sample.groupId + ' | ' + sample.variantId + ' | ' + sample.level + ' | ' + sample.strategy;
      head.append(title, meta);

      const promptEl = document.createElement('div');
      promptEl.className = 'pv-prompt';
      promptEl.textContent = sample.prompt;

      const host = document.createElement('div');
      host.className = 'pv-host';

      const io = document.createElement('div');
      io.className = 'pv-io';
      const stateEl = document.createElement('div');
      stateEl.className = 'pv-state';
      stateEl.textContent = 'state: (chưa nhập)';
      const btns = document.createElement('div');
      btns.style.display = 'flex';
      btns.style.gap = '6px';
      const btnRemount = document.createElement('button');
      btnRemount.type = 'button';
      btnRemount.textContent = 'Test Reset & Remount';
      btns.append(btnRemount);
      io.append(stateEl, btns);

      card.append(head, promptEl, host, io);

      let currentView = null;
      function doMount() {
        if (currentView && typeof currentView.destroy === 'function') {
          try { currentView.destroy(); } catch (_) {}
        }
        host.textContent = '';
        const v = window.G74Type1C2.mount(host, JSON.parse(JSON.stringify(sample.plan)), {
          onChange(st) {
            const val = (st && (st.value || st.answer)) || JSON.stringify(st || {});
            stateEl.textContent = 'state: ' + String(val);
          }
        });
        currentView = v;
        if (!v || !v.ok) {
          stateEl.textContent = 'MOUNT FAIL: ' + JSON.stringify(v);
          return false;
        }
        stateEl.textContent = 'MOUNT OK | mẫu đáp án: ' + sample.answerHint;
        return true;
      }

      host.addEventListener('pointerdown', () => {
        activeView = currentView;
        if (host.querySelector('[data-d1-keypad="1"]')) dock.classList.add('open');
      });
      btnRemount.addEventListener('click', () => { doMount(); });

      const ok = doMount();
      stage.appendChild(card);
      return ok;
    }

    let okCount = 0;
    SAMPLES.forEach(s => { if (mountCard(s)) okCount += 1; });
    const total = window.G74Type1C2 && window.G74Type1C2.templates ? window.G74Type1C2.templates.length : 0;
    badge.textContent = (okCount === 37 && total === 37 ? 'PASS ' : 'FAIL ') + okCount + '/' + total + ' D1_MULTI_V1';
    if (okCount !== 37 || total !== 37) badge.classList.add('fail');

    document.getElementById('btnDesktop').addEventListener('click', function () {
      stage.classList.remove('mobile-390');
      this.classList.add('active');
      document.getElementById('btnMobile').classList.remove('active');
    });
    document.getElementById('btnMobile').addEventListener('click', function () {
      stage.classList.add('mobile-390');
      this.classList.add('active');
      document.getElementById('btnDesktop').classList.remove('active');
    });
    document.getElementById('btnDock').addEventListener('click', () => dock.classList.toggle('open'));
    document.getElementById('btnPrint').addEventListener('click', () => window.print());
    groupFilter.addEventListener('change', () => {
      const g = groupFilter.value;
      stage.querySelectorAll('.pv-card').forEach(c => {
        c.style.display = (g === 'ALL' || c.dataset.group === g) ? '' : 'none';
      });
    });
  })();
  </script>
</body>
</html>
`;

  fs.writeFileSync(OUT_HTML, html.replace(/\r\n/g, '\n'), 'utf8');
  console.log(`[PASS] Da sinh qa/be-hoc-d1/preview_37_widgets.html (${Buffer.byteLength(html, 'utf8')} B) voi ${orderedSamples.length}/37 real widgets!`);
}

buildPreview();
