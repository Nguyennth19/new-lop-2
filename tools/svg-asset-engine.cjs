/* File: tools/svg-asset-engine.cjs */
'use strict';

function escXml(v) {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function num(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function wrapSvg(viewBox, width, height, inner, ariaLabel = 'Hình minh họa toán học') {
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${width}" height="${height}" role="img" aria-label="${escXml(ariaLabel)}">`,
    inner,
    '</svg>'
  ].join('');
}

// 1. Tia số (number_line)
function renderNumberLine(spec = {}) {
  const start = Math.floor(num(spec.start, 0));
  const end = Math.max(start + 1, Math.floor(num(spec.end, 10)));
  const step = Math.max(1, Math.floor(num(spec.step, 1)));
  const highlight = Array.isArray(spec.highlight) ? spec.highlight.map(Number) : [];
  const hidden = Array.isArray(spec.hidden)
    ? spec.hidden.map(Number)
    : (spec.hidden !== undefined && spec.hidden !== null ? [Number(spec.hidden)] : []);
  const focus = Array.isArray(spec.focus) ? spec.focus.map(Number) : [];
  const wrongTick = spec.wrongTick !== undefined && spec.wrongTick !== null ? Number(spec.wrongTick) : null;
  const wrongLabel = spec.wrongLabel !== undefined && spec.wrongLabel !== null ? String(spec.wrongLabel) : '';
  const jump = spec.jump && typeof spec.jump === 'object' ? spec.jump : null;

  const w = 480, h = 116, padX = 36, yLine = 60;
  const span = end - start;
  const xOf = val => padX + ((val - start) / span) * (w - padX * 2);

  const parts = [];
  parts.push(`<line x1="${padX - 10}" y1="${yLine}" x2="${w - padX + 12}" y2="${yLine}" stroke="#1e293b" stroke-width="2.5" stroke-linecap="round"/>`);
  parts.push(`<polygon points="${w - padX + 18},${yLine} ${w - padX + 8},${yLine - 5} ${w - padX + 8},${yLine + 5}" fill="#1e293b"/>`);

  for (let v = start; v <= end; v += step) {
    const x = xOf(v);
    const isHi = highlight.includes(v);
    const isHidden = hidden.includes(v);
    const isFocus = focus.includes(v);
    const isWrong = wrongTick !== null && v === wrongTick;

    parts.push(`<line x1="${x.toFixed(1)}" y1="${yLine - 7}" x2="${x.toFixed(1)}" y2="${yLine + 7}" stroke="${isHi ? '#dc2626' : (isHidden ? '#d97706' : '#334155')}" stroke-width="${isHi || isHidden ? '2.8' : '2'}"/>`);
    if (isHi) {
      parts.push(`<circle cx="${x.toFixed(1)}" cy="${yLine}" r="6" fill="#fef08a" stroke="#dc2626" stroke-width="2"/>`);
    }

    if (isHidden) {
      parts.push(`<rect x="${(x - 16).toFixed(1)}" y="${yLine + 11}" width="32" height="24" rx="7" fill="#fffbeb" stroke="#f59e0b" stroke-width="2" stroke-dasharray="4 2"/>`);
      parts.push(`<text x="${x.toFixed(1)}" y="${yLine + 28}" text-anchor="middle" font-size="14" font-family="sans-serif" font-weight="800" fill="#b45309">?</text>`);
    } else if (isWrong && wrongLabel) {
      parts.push(`<rect x="${(x - 16).toFixed(1)}" y="${yLine + 11}" width="32" height="24" rx="7" fill="#fef2f2" stroke="#ef4444" stroke-width="2"/>`);
      parts.push(`<text x="${x.toFixed(1)}" y="${yLine + 28}" text-anchor="middle" font-size="13" font-family="sans-serif" font-weight="800" fill="#b91c1c">${escXml(wrongLabel)}</text>`);
    } else if (isFocus) {
      parts.push(`<rect x="${(x - 15).toFixed(1)}" y="${yLine + 12}" width="30" height="22" rx="7" fill="#dbeafe" stroke="#3b82f6" stroke-width="1.5"/>`);
      parts.push(`<text x="${x.toFixed(1)}" y="${yLine + 27}" text-anchor="middle" font-size="13" font-family="sans-serif" font-weight="700" fill="#1d4ed8">${escXml(v)}</text>`);
    } else {
      parts.push(`<text x="${x.toFixed(1)}" y="${yLine + 26}" text-anchor="middle" font-size="13" font-family="sans-serif" font-weight="${isHi ? '700' : '500'}" fill="${isHi ? '#b91c1c' : '#0f172a'}">${escXml(v)}</text>`);
    }
  }

  if (jump && jump.from !== undefined && jump.to !== undefined) {
    const x1 = xOf(num(jump.from));
    const x2 = xOf(num(jump.to));
    const midX = (x1 + x2) / 2;
    const arcY = Math.max(12, yLine - Math.min(42, Math.abs(x2 - x1) * 0.35 + 18));
    parts.push(`<path d="M ${x1.toFixed(1)} ${yLine - 8} Q ${midX.toFixed(1)} ${arcY.toFixed(1)} ${x2.toFixed(1)} ${yLine - 8}" fill="none" stroke="#0284c7" stroke-width="2.2" stroke-dasharray="5 3"/>`);
    if (jump.label) {
      parts.push(`<text x="${midX.toFixed(1)}" y="${Math.max(12, arcY - 4).toFixed(1)}" text-anchor="middle" font-size="12" font-family="sans-serif" font-weight="700" fill="#0369a1">${escXml(jump.label)}</text>`);
    }
  }

  return wrapSvg(`0 0 ${w} ${h}`, w, h, parts.join(''), 'Tia số');
}

// 2. Đồng hồ kim (analog_clock)
function renderAnalogClock(spec = {}) {
  const hour = ((Math.floor(num(spec.hour, 3)) % 12) + 12) % 12 || 12;
  const minute = ((Math.floor(num(spec.minute, 0)) % 60) + 60) % 60;
  const cx = 80, cy = 80, r = 64;

  const parts = [];
  parts.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="#fffbeb" stroke="#d97706" stroke-width="3.5"/>`);
  parts.push(`<circle cx="${cx}" cy="${cy}" r="${r - 6}" fill="#ffffff" stroke="#fde68a" stroke-width="1.5"/>`);

  for (let i = 0; i < 60; i++) {
    const ang = (i * 6 - 90) * (Math.PI / 180);
    const isHour = i % 5 === 0;
    const rOuter = r - 7;
    const rInner = isHour ? r - 16 : r - 11;
    const x1 = cx + Math.cos(ang) * rInner;
    const y1 = cy + Math.sin(ang) * rInner;
    const x2 = cx + Math.cos(ang) * rOuter;
    const y2 = cy + Math.sin(ang) * rOuter;
    parts.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#334155" stroke-width="${isHour ? '2.2' : '1'}"/>`);
  }

  for (let hNum = 1; hNum <= 12; hNum++) {
    const ang = (hNum * 30 - 90) * (Math.PI / 180);
    const tx = cx + Math.cos(ang) * (r - 25);
    const ty = cy + Math.sin(ang) * (r - 25) + 4;
    parts.push(`<text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="middle" font-size="11.5" font-family="sans-serif" font-weight="700" fill="#1e293b">${hNum}</text>`);
  }

  const minAngle = (minute * 6 - 90) * (Math.PI / 180);
  const mx = cx + Math.cos(minAngle) * (r - 22);
  const my = cy + Math.sin(minAngle) * (r - 22);
  parts.push(`<line x1="${cx}" y1="${cy}" x2="${mx.toFixed(1)}" y2="${my.toFixed(1)}" stroke="#0284c7" stroke-width="3" stroke-linecap="round"/>`);

  const hourAngle = (((hour % 12) + minute / 60) * 30 - 90) * (Math.PI / 180);
  const hx = cx + Math.cos(hourAngle) * (r - 34);
  const hy = cy + Math.sin(hourAngle) * (r - 34);
  parts.push(`<line x1="${cx}" y1="${cy}" x2="${hx.toFixed(1)}" y2="${hy.toFixed(1)}" stroke="#dc2626" stroke-width="4.2" stroke-linecap="round"/>`);
  parts.push(`<circle cx="${cx}" cy="${cy}" r="4.5" fill="#0f172a"/>`);

  return wrapSvg('0 0 160 160', 160, 160, parts.join(''), `Đồng hồ ${hour} giờ ${minute} phút`);
}

// 3. Hình học / đường gấp khúc / tứ giác (geometry_shapes)
function renderGeometryShapes(spec = {}) {
  const shape = String(spec.shape || 'triangle').toLowerCase();
  const label = String(spec.label || '');
  const w = 180, h = 130;
  let body = '';

  if (shape === 'rectangle' || shape === 'square') {
    const rw = shape === 'square' ? 84 : 112;
    const rh = 78;
    const x = (w - rw) / 2, y = (h - rh) / 2;
    body = `<rect x="${x}" y="${y}" width="${rw}" height="${rh}" rx="4" fill="#dbeafe" stroke="#2563eb" stroke-width="2.5"/>`;
  } else if (shape === 'polyline') {
    body = `<polyline points="24,96 66,34 114,82 156,36" fill="none" stroke="#0284c7" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>`;
  } else if (shape === 'pentagon') {
    body = `<polygon points="90,20 144,58 123,110 57,110 36,58" fill="#fef3c7" stroke="#d97706" stroke-width="2.5"/>`;
  } else {
    body = `<polygon points="90,22 146,104 34,104" fill="#dcfce7" stroke="#16a34a" stroke-width="2.5"/>`;
  }

  const labelEl = label
    ? `<text x="${w / 2}" y="${h - 6}" text-anchor="middle" font-size="12" font-family="sans-serif" font-weight="700" fill="#1e293b">${escXml(label)}</text>`
    : '';
  return wrapSvg(`0 0 ${w} ${h}`, w, h, body + labelEl, label || shape);
}

// 4. Nhóm vật đếm (counting_objects)
function renderCountingObjects(spec = {}) {
  const count = Math.max(1, Math.min(20, Math.floor(num(spec.count, 3))));
  const cols = Math.max(1, Math.min(5, Math.floor(num(spec.cols, Math.min(count, 5)))));
  const color = String(spec.color || '#38bdf8');
  const rows = Math.ceil(count / cols);
  const cell = 38, gap = 8;
  const w = cols * cell + (cols + 1) * gap;
  const h = rows * cell + (rows + 1) * gap;

  const parts = [];
  for (let i = 0; i < count; i++) {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const x = gap + c * (cell + gap) + cell / 2;
    const y = gap + r * (cell + gap) + cell / 2;
    parts.push(`<circle cx="${x}" cy="${y}" r="14" fill="${escXml(color)}" stroke="#0f172a" stroke-width="2"/>`);
  }
  return wrapSvg(`0 0 ${w} ${h}`, w, h, parts.join(''), `Nhóm ${count} vật`);
}

// 5. Lịch tháng (monthly_calendar)
function renderMonthlyCalendar(spec = {}) {
  const title = String(spec.title || 'Lịch tháng');
  const days = Math.max(28, Math.min(31, Math.floor(num(spec.days, 30))));
  const highlightDay = Math.floor(num(spec.highlightDay, 0));
  const w = 238, h = 166;
  const parts = [
    `<rect x="4" y="4" width="${w - 8}" height="${h - 8}" rx="10" fill="#ffffff" stroke="#94a3b8" stroke-width="2"/>`,
    `<rect x="4" y="4" width="${w - 8}" height="28" rx="10" fill="#e0f2fe"/>`,
    `<text x="${w / 2}" y="22" text-anchor="middle" font-size="12.5" font-family="sans-serif" font-weight="700" fill="#0369a1">${escXml(title)}</text>`
  ];
  const startX = 16, startY = 44, colW = 30, rowH = 21;
  for (let d = 1; d <= days; d++) {
    const idx = d - 1;
    const r = Math.floor(idx / 7);
    const c = idx % 7;
    const cx = startX + c * colW + colW / 2;
    const cy = startY + r * rowH + 11;
    if (d === highlightDay) {
      parts.push(`<circle cx="${cx}" cy="${cy - 3.5}" r="9" fill="#fde047" stroke="#ca8a04" stroke-width="1.6"/>`);
    }
    parts.push(`<text x="${cx}" y="${cy}" text-anchor="middle" font-size="11" font-family="sans-serif" font-weight="${d === highlightDay ? '700' : '500'}" fill="#0f172a">${d}</text>`);
  }
  return wrapSvg(`0 0 ${w} ${h}`, w, h, parts.join(''), title);
}

// 6. Cân đĩa (balance_scale)
function renderBalanceScale(spec = {}) {
  const leftLabel = String(spec.leftLabel || 'Trái');
  const rightLabel = String(spec.rightLabel || 'Phải');
  const tilt = Math.max(-10, Math.min(10, num(spec.tilt, 0)));
  const w = 260, h = 140;
  const parts = [
    '<polygon points="114,126 146,126 130,52" fill="#cbd5e1" stroke="#475569" stroke-width="2"/>',
    `<g transform="rotate(${tilt} 130 52)">`,
    '<line x1="45" y1="52" x2="215" y2="52" stroke="#1e293b" stroke-width="3.5" stroke-linecap="round"/>',
    '<line x1="45" y1="52" x2="45" y2="86" stroke="#64748b" stroke-width="2"/>',
    '<line x1="215" y1="52" x2="215" y2="86" stroke="#64748b" stroke-width="2"/>',
    '<rect x="15" y="86" width="60" height="10" rx="4" fill="#93c5fd" stroke="#2563eb" stroke-width="2"/>',
    '<rect x="185" y="86" width="60" height="10" rx="4" fill="#fcd34d" stroke="#d97706" stroke-width="2"/>',
    `<text x="45" y="42" text-anchor="middle" font-size="12" font-family="sans-serif" font-weight="700" fill="#1e293b">${escXml(leftLabel)}</text>`,
    `<text x="215" y="42" text-anchor="middle" font-size="12" font-family="sans-serif" font-weight="700" fill="#1e293b">${escXml(rightLabel)}</text>`,
    '</g>'
  ];
  return wrapSvg(`0 0 ${w} ${h}`, w, h, parts.join(''), `Cân đĩa: ${leftLabel} và ${rightLabel}`);
}

// 7. Bình đong lít (liquid_containers)
function renderLiquidContainers(spec = {}) {
  const capacity = Math.max(1, Math.floor(num(spec.capacity, 5)));
  const level = Math.max(0, Math.min(capacity, num(spec.level, 2)));
  const label = String(spec.label || `${level} l`);
  const w = 130, h = 156;
  const boxX = 33, boxY = 26, boxW = 64, boxH = 104;
  const ratio = level / capacity;
  const fillH = Math.round(boxH * ratio);
  const fillY = boxY + (boxH - fillH);

  const parts = [
    `<rect x="${boxX}" y="${boxY}" width="${boxW}" height="${boxH}" rx="8" fill="#f8fafc" stroke="#0284c7" stroke-width="2.5"/>`,
    fillH > 0
      ? `<rect x="${boxX + 2}" y="${fillY}" width="${boxW - 4}" height="${Math.max(2, fillH - 2)}" rx="6" fill="#7dd3fc"/>`
      : '',
    `<text x="${w / 2}" y="18" text-anchor="middle" font-size="12" font-family="sans-serif" font-weight="700" fill="#0369a1">${escXml(label)}</text>`,
    `<text x="${w / 2}" y="${h - 6}" text-anchor="middle" font-size="11" font-family="sans-serif" fill="#475569">Tối đa ${capacity} l</text>`
  ];
  return wrapSvg(`0 0 ${w} ${h}`, w, h, parts.join(''), label);
}


// 8. So do tach - gop so (number_bond)
function renderNumberBond(spec = {}) {
  const isBlank = v => v === null || v === undefined || String(v).trim() === '' || String(v).trim() === '?';
  const total = isBlank(spec.total) ? '?' : String(spec.total);
  const left = isBlank(spec.left) ? '?' : String(spec.left);
  const right = isBlank(spec.right) ? '?' : String(spec.right);
  const caption = spec.caption ? String(spec.caption) : '';

  const w = 260, h = caption ? 168 : 142;
  const parts = [];
  parts.push('<path d="M 116 54 Q 92 74 78 90" fill="none" stroke="#2563eb" stroke-width="3" stroke-linecap="round"/>');
  parts.push('<path d="M 144 54 Q 168 74 182 90" fill="none" stroke="#2563eb" stroke-width="3" stroke-linecap="round"/>');

  // O tong o tren
  const totalBlank = total === '?';
  parts.push(`<rect x="86" y="14" width="88" height="40" rx="12" fill="${totalBlank ? '#fffbeb' : '#ffffff'}" stroke="#f59e0b" stroke-width="2.8" ${totalBlank ? 'stroke-dasharray="5 3"' : ''}/>`);
  parts.push(`<text x="130" y="40" text-anchor="middle" font-size="18" font-family="sans-serif" font-weight="800" fill="${totalBlank ? '#b45309' : '#0f172a'}">${escXml(total)}</text>`);

  // Hai nhanh trai / phai o duoi
  const drawChild = (cx, val) => {
    const blank = val === '?';
    parts.push(`<circle cx="${cx}" cy="110" r="24" fill="${blank ? '#fffbeb' : '#ffffff'}" stroke="${blank ? '#f59e0b' : '#2563eb'}" stroke-width="2.6" ${blank ? 'stroke-dasharray="5 3"' : ''}/>`);
    parts.push(`<text x="${cx}" y="116" text-anchor="middle" font-size="17" font-family="sans-serif" font-weight="800" fill="${blank ? '#b45309' : '#0f172a'}">${escXml(val)}</text>`);
  };
  drawChild(72, left);
  drawChild(188, right);

  if (caption) {
    parts.push(`<text x="130" y="158" text-anchor="middle" font-size="14" font-family="sans-serif" font-weight="700" fill="#1e293b">${escXml(caption)}</text>`);
  }
  return wrapSvg(`0 0 ${w} ${h}`, w, h, parts.join(''), 'Sơ đồ tách gộp số');
}

const TEMPLATES = Object.freeze({
  number_line: renderNumberLine,
  analog_clock: renderAnalogClock,
  geometry_shapes: renderGeometryShapes,
  counting_objects: renderCountingObjects,
  monthly_calendar: renderMonthlyCalendar,
  balance_scale: renderBalanceScale,
  liquid_containers: renderLiquidContainers,
  number_bond: renderNumberBond
});

function renderSvg(templateName, spec = {}) {
  const fn = TEMPLATES[templateName];
  if (!fn) {
    throw new Error(`Mẫu SVG không tồn tại: ${templateName}`);
  }
  return fn(spec);
}

function svgDataUri(templateName, spec = {}) {
  const svg = renderSvg(templateName, spec);
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

module.exports = Object.freeze({
  TEMPLATES,
  renderSvg,
  svgDataUri
});
