'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { exec } = require('node:child_process');

const c21 = fs.readFileSync(path.join(process.cwd(), '21_LyThuyetToan.html'), 'utf8');
const master = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'docs/specs/toan_b01_b75_master.json'), 'utf8'));
const safeCode = c21.replace(/<\/script>/gi, '<\\/script>');
const normalizedMaster = master.map((x, i) => {
  const n = i + 1;
  const lid = 'toan_b' + (n < 10 ? '0' + n : String(n));
  return { n, id: lid, title: x.title || x.ten_bai || ('Bài ' + n) };
});
const safeMaster = JSON.stringify(normalizedMaster).replace(/<\/script>/gi, '<\\/script>');

const html = `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Preview Lý thuyết Toán 2 (B01–B75)</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;font-family:"Segoe UI",system-ui,sans-serif;background:#f1f5f9;color:#0f172a}
  .bar{position:sticky;top:0;z-index:20;display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:10px 16px;background:#0f172a;color:#fff;box-shadow:0 2px 10px rgba(0,0,0,.15)}
  .bar strong{font-size:14px;margin-right:4px}
  .bar select,.bar button{font:inherit;font-size:13px;padding:6px 10px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#fff;cursor:pointer}
  .bar button:hover{background:#334155}
  .bar button.active{background:#2563eb;border-color:#60a5fa;font-weight:700}
  .bar select{max-width:420px}
  .wrap{max-width:860px;margin:20px auto;padding:0 14px 40px}
  #mathFullScreen{background:#fff;border-radius:18px;padding:22px;box-shadow:0 8px 28px rgba(15,23,42,.08);border:1px solid #e2e8f0}
  .ml-theory-head{margin-bottom:14px;padding-bottom:12px;border-bottom:1px dashed #cbd5e1}
  .ml-theory-head h2,.ml-theory-head h3{margin:0 0 6px;color:#0f172a}
  .ml-theory-head p{margin:0;color:#475569;font-size:14px}
  #mathFullScreen ol{margin:10px 0 16px;padding-left:20px;line-height:1.6}
  #mathFullScreen ol li{margin-bottom:6px}
  .ml-theory-demo{display:flex;flex-wrap:wrap;gap:14px;align-items:flex-start;justify-content:center}
  .ml-theory-calculation{background:#f8fafc;border:1px solid #cbd5e1;border-radius:12px;padding:12px 16px;min-width:170px}
  .ml-theory-vertical{font-family:ui-monospace,Consolas,monospace;font-size:20px;font-weight:800;margin-top:6px}
  .ml-theory-twocol{display:grid;grid-template-columns:36px 36px;text-align:center;position:relative;gap:4px}
  .ml-theory-twocol.muted{font-size:11px;color:#64748b;font-family:inherit}
  .ml-theory-twocol.border{border-bottom:2px solid #0f172a;padding-bottom:4px}
  .ml-theory-twocol em{position:absolute;left:-14px;top:0;font-style:normal;color:#dc2626}
  .ml-theory-twocol.result{color:#15803d;padding-top:4px}
  .ml-theory-steps{flex:1;min-width:220px;font-size:14px;line-height:1.55}
  .ml-theory-steps p{margin:0 0 6px}
  #mlTheoryStatus{margin-top:14px;padding:10px 14px;border-radius:10px;background:#eff6ff;border:1px solid #bfdbfe;color:#1e3a8a;font-size:14px;font-weight:600}
  .err{padding:16px;border-radius:12px;background:#fef2f2;border:1px solid #fecaca;color:#991b1b;font-weight:600;white-space:pre-wrap}
</style>
</head>
<body>
<div class="bar">
  <strong>Preview Toán 2</strong>
  <button type="button" id="btnB2" class="active">Đợt 2 (B25–B36)</button>
  <button type="button" id="btnB1">Đợt 1 (B01–B24)</button>
  <button type="button" id="btnAll">Tất cả đã có</button>
  <button type="button" id="btnPrev">← Trước</button>
  <select id="selLesson"></select>
  <button type="button" id="btnNext">Sau →</button>
  <span id="lblCount" style="margin-left:auto;font-size:12px;color:#94a3b8"></span>
</div>
<div class="wrap">
  <div id="mathFullScreen"></div>
</div>
<script>
window.__previewErrors = [];
window.onerror = function(msg, src, line){
  window.__previewErrors.push(msg + ' (dòng ' + line + ')');
};
window.muiIcon = function(name){
  const map = { sparkles:'✨', refresh:'🔄', check:'✅', ruler:'📏', clock:'🕒', calendar:'📅' };
  return '<span style="display:inline-block;margin-right:4px">' + (map[name] || '🔹') + '</span>';
};
var boDuLieuToan = null;
<\/script>
<script>
${safeCode}
<\/script>
<script>
(function(){
  const MASTER = ${safeMaster};
  const root = document.getElementById('mathFullScreen');
  if (typeof renderLyThuyetToan !== 'function') {
    root.innerHTML = '<div class="err">Không nạp được renderLyThuyetToan().\\n' + window.__previewErrors.join('\\n') + '</div>';
    return;
  }

  const available = MASTER.filter(m => {
    try {
      boDuLieuToan = { lesson: { id: m.id, title: m.title } };
      const html = renderLyThuyetToan();
      if (typeof html !== 'string') return false;
      if (m.n !== 20 && html.includes('Bài 20: Phép cộng (có nhớ)')) return false;
      return html.includes('data-ml-tv-act=') || html.includes('data-ml-regroup');
    } catch (e) {
      return false;
    }
  });

  let list = [];
  let idx = 0;
  const sel = document.getElementById('selLesson');
  const lbl = document.getElementById('lblCount');
  const btns = { b2: document.getElementById('btnB2'), b1: document.getElementById('btnB1'), all: document.getElementById('btnAll') };

  function renderCurrent(){
    if(!list.length){ root.innerHTML = '<div class="err">Chưa có bài nào trong nhóm này.</div>'; return; }
    const item = list[idx];
    sel.value = item.id;
    lbl.textContent = (idx + 1) + ' / ' + list.length + ' bài (' + item.id + ')';
    boDuLieuToan = { lesson: { id: item.id, title: item.title } };
    try {
      root.innerHTML = renderLyThuyetToan();
    } catch (e) {
      root.innerHTML = '<div class="err">Lỗi render ' + item.id + ': ' + e.message + '</div>';
    }
  }

  function setFilter(mode){
    Object.values(btns).forEach(b => b.classList.remove('active'));
    btns[mode].classList.add('active');
    if(mode === 'b2') list = available.filter(x => x.n >= 25 && x.n <= 36);
    else if(mode === 'b1') list = available.filter(x => x.n >= 1 && x.n <= 24);
    else list = available.slice();
    sel.innerHTML = list.map(x => '<option value="' + x.id + '">' + x.id.toUpperCase() + ' — ' + x.title + '</option>').join('');
    idx = 0;
    renderCurrent();
  }

  btns.b2.onclick = () => setFilter('b2');
  btns.b1.onclick = () => setFilter('b1');
  btns.all.onclick = () => setFilter('all');
  sel.onchange = () => { idx = Math.max(0, list.findIndex(x => x.id === sel.value)); renderCurrent(); };
  document.getElementById('btnPrev').onclick = () => { if(list.length){ idx = (idx - 1 + list.length) % list.length; renderCurrent(); } };
  document.getElementById('btnNext').onclick = () => { if(list.length){ idx = (idx + 1) % list.length; renderCurrent(); } };

  setFilter('b2');
})();
<\/script>
</body>
</html>`;

const outPath = path.join(os.tmpdir(), 'preview-ly-thuyet-toan2.html');
fs.writeFileSync(outPath, html, 'utf8');
console.log('[OK] Da tao trang preview tai:', outPath);
exec('start "" "' + outPath + '"');