/* File: TienDoHocTap.gs */
/**
 * G5/G6/P2 – Tiến độ học & Chấm điểm máy chủ đa bài (75 bài Toán 2 × 6 Cấu trúc Đáp án Gốc).
 * - Không tin điểm số hay localStorage từ trình duyệt; máy chủ tự chấm từ KhoBaiHoc.gs.
 * - Ghi đúng chuẩn 12 cột 90_Lan_lam_bai và 9 cột 91_So_sao (tương thích 100% ThanhTichMayChu.gs & ThanhTichBaoCao.gs).
 * - Chuẩn Enterprise GAS V8: var toàn cục, LockService.waitLock(30000), Batch setValues() 1 lần/sheet.
 */
var TD_MAX_QUESTIONS_PER_SUBMIT = 120;
var TD_MAX_FIELDS_PER_QUESTION = 30;
var TD_MAX_FIELD_LENGTH = 500;

function layTienDoHocTap(lessonId) {
  const targetId = /^toan_b\d{1,3}$/.test(String(lessonId || '')) ? String(lessonId) : 'toan_b20';
  const prefix = targetId + '_';
  const profileId = achProfile_();
  const allAttempts = achRows_(achS_(ACH_ATTEMPTS, ACH_HEADERS_ATTEMPTS))
    .filter(x => x.profile_id === profileId);
  const attempts = allAttempts.filter(x => x.lesson_id === targetId);
  const events = achRows_(achS_(ACH_LEDGER, ACH_HEADERS_LEDGER))
    .filter(x => x.profile_id === profileId);

  const completedLevels = { LV1: false, LV2: false, LV3: false };
  const allCompletedLevels = {};
  const correctQuestions = {};

  for (let i = 0; i < events.length; i++) {
    const x = events[i];
    if (x.event_type !== 'level_done') continue;
    const lid = String(x.lesson_id || '').trim();
    const lv = String(x.level || '').trim().toUpperCase();
    if (!/^toan_b\d{1,3}$/.test(lid) || !/^LV[123]$/.test(lv)) continue;
    if (!allCompletedLevels[lid]) allCompletedLevels[lid] = { LV1: false, LV2: false, LV3: false };
    allCompletedLevels[lid][lv] = true;
    if (lid === targetId) completedLevels[lv] = true;
  }

  for (let i = 0; i < attempts.length; i++) {
    let ids = [];
    try { ids = JSON.parse(String(attempts[i].correct_ids || '[]')); } catch (e) {}
    if (Array.isArray(ids)) {
      for (let j = 0; j < ids.length; j++) {
        if (String(ids[j]).indexOf(prefix) === 0) correctQuestions[ids[j]] = true;
      }
    }
  }

  return {
    lessonId: targetId,
    completedLevels: completedLevels,
    allCompletedLevels: allCompletedLevels,
    correctQuestions: correctQuestions,
    attemptCount: attempts.length,
    serverTime: new Date().toISOString(),
    source: 'server'
  };
}

function tdNormOp_(raw) {
  const s = String(raw === undefined || raw === null ? '' : raw).trim();
  if (s === '+' || s === '＋') return '+';
  if (s === '-' || s === '−' || s === '–' || s === '—') return '-';
  if (s === '*' || s === '×' || s === 'x' || s === 'X') return '*';
  if (s === '/' || s === '÷' || s === ':') return '/';
  if (s === '=') return '=';
  return s;
}

function tdNormText_(raw) {
  return String(raw === undefined || raw === null ? '' : raw).trim().replace(/\s+/g, ' ');
}

function tdNormClock_(raw) {
  const s = tdNormText_(raw);
  const m = s.match(/^(\d{1,2})\s*[:hH]\s*(\d{1,2})$/);
  if (!m) return null;
  return String(Number(m[1])) + ':' + String(Number(m[2])).padStart(2, '0');
}

function tdMatchExactValue_(gotRaw, expRaw) {
  const got = tdNormText_(gotRaw);
  const exp = tdNormText_(expRaw);
  if (!got || !exp) return false;
  const gClock = tdNormClock_(got);
  const eClock = tdNormClock_(exp);
  if (gClock && eClock) return gClock === eClock;
  const gNum = Number(got.replace(',', '.'));
  const eNum = Number(exp.replace(',', '.'));
  if (isFinite(gNum) && isFinite(eNum) && /^[+-]?\d+(?:[.,]\d+)?$/.test(got) && /^[+-]?\d+(?:[.,]\d+)?$/.test(exp)) {
    return gNum === eNum;
  }
  return got.toLowerCase() === exp.toLowerCase();
}

function tdNormSortedList_(raw) {
  return String(raw || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean)
    .sort()
    .join(',');
}

function tdNormOrderedList_(raw) {
  return String(raw || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean)
    .join(',');
}

function tdNormBucketOrRowMap_(raw) {
  return String(raw || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean)
    .map(entry => {
      const idx = entry.indexOf(':');
      if (idx === -1) return entry;
      const k = entry.slice(0, idx).trim();
      const vPart = entry.slice(idx + 1).trim();
      const vNorm = vPart.indexOf('+') !== -1
        ? vPart.split('+').map(x => x.trim()).filter(Boolean).sort().join('+')
        : vPart;
      return k + ':' + vNorm;
    })
    .sort()
    .join(',');
}

/**
 * Bộ chấm máy chủ theo 6 Cấu trúc Đáp án Gốc (Answer Primitives):
 * 1. EXACT_VALUE      : mental, counting, number_input, single-value measurement/capacity/weight
 * 2. SLOT_MAP         : vertical (+/- 2-3 chữ số), missing_digit, dãy số/bảng nhiều ô trống (puzzle)
 * 3. EQUATION_ANSWER  : word_problem (chuẩn hóa + - * /, khóa thứ tự với phép trừ và chia)
 * 4. CHOICE_SET       : choice (D4), geometry chọn hình (D5)
 * 5. PAIR_MAP         : matching (D3), geometry ghép vị trí (D5)
 * 6. SEQUENCE_BUCKET / ROW_MAP : drag_sort (D6), comparison (D7), pictograph (D9), multi-row D8
 */
function tdParseSimpleRowMap_(raw) {
  const out = {};
  const parts = String(raw || '').split(',');
  for (let i = 0; i < parts.length; i++) {
    const item = parts[i].trim();
    if (!item) continue;
    const idx = item.indexOf(':');
    if (idx === -1) return null;
    const k = item.slice(0, idx).trim();
    const vPart = item.slice(idx + 1).trim();
    if (!k) return null;
    out[k] = vPart;
  }
  return out;
}

function tdMatchRowMapWithAlt_(gotRaw, expRaw) {
  const expStr = String(expRaw || '');
  if (expStr.indexOf('|') === -1 && tdNormBucketOrRowMap_(gotRaw) === tdNormBucketOrRowMap_(expRaw)) {
    return true;
  }
  const gMap = tdParseSimpleRowMap_(gotRaw);
  const eMap = tdParseSimpleRowMap_(expStr);
  if (!gMap || !eMap) return false;
  const eKeys = Object.keys(eMap).sort();
  const gKeys = Object.keys(gMap).sort();
  if (eKeys.length !== gKeys.length) return false;
  for (let i = 0; i < eKeys.length; i++) {
    const k = eKeys[i];
    if (gKeys[i] !== k) return false;
    const gotVal = gMap[k];
    const alts = eMap[k].split('|').map(function(x) { return x.trim(); }).filter(Boolean);
    const matched = alts.some(function(alt) {
      if (alt.indexOf('+') !== -1 || gotVal.indexOf('+') !== -1) {
        const gSort = gotVal.split('+').map(function(x) { return x.trim(); }).filter(Boolean).sort().join('+');
        const aSort = alt.split('+').map(function(x) { return x.trim(); }).filter(Boolean).sort().join('+');
        return gSort === aSort;
      }
      return tdMatchExactValue_(gotVal, alt);
    });
    if (!matched) return false;
  }
  return true;
}

function tdCheckQuestion_(q, fields) {
  const f = fields && typeof fields === 'object' ? fields : {};
  const v = k => String(f[k] === undefined || f[k] === null ? '' : f[k]).trim();
  const type = String(q.type || '').trim();

  // Primitive 2A: SLOT_MAP (missing_digit hoặc câu có mảng puzzle nhiều ô)
  if (type === 'missing_digit' || (Array.isArray(q.puzzle) && q.puzzle.length > 0 && type !== 'vertical')) {
    if (!Array.isArray(q.puzzle) || !q.puzzle.length) return false;
    return q.puzzle.every((row, ri) =>
      Array.isArray(row) && row.every((cell, ci) =>
        !cell || typeof cell !== 'object' || cell.ans === undefined || v('p' + ri + ci) === String(cell.ans).trim()
      )
    );
  }

  // Primitive 2B: SLOT_MAP (vertical — đặt tính dọc hỗ trợ cả + và -, 2 đến 3 chữ số)
  if (type === 'vertical') {
    const op = tdNormOp_(q.op || '+');
    const n1 = Number(q.n1);
    const n2 = Number(q.n2);
    const ansNum = Number(q.answer);
    if (!isFinite(n1) || !isFinite(n2) || !isFinite(ansNum)) return false;

    const is3Digit = Math.max(Math.abs(n1), Math.abs(n2), Math.abs(ansNum)) >= 100;
    const ansStr = String(Math.abs(Math.round(ansNum))).padStart(is3Digit ? 3 : 2, '0');
    const onesExp = ansStr[ansStr.length - 1];
    const tensExp = ansStr[ansStr.length - 2];
    const hundredsExp = is3Digit ? ansStr[ansStr.length - 3] : '';

    if (v('ones') !== onesExp || v('tens') !== tensExp) return false;
    if (is3Digit && Object.prototype.hasOwnProperty.call(f, 'hundreds') && v('hundreds') !== hundredsExp) return false;

    const needCarryOrBorrow = op === '-'
      ? ((n1 % 10) < (n2 % 10) ? '1' : '0')
      : (((n1 % 10) + (n2 % 10)) >= 10 ? '1' : '0');

    const carryGot = v('carry') !== '' ? v('carry') : v('borrow');
    if (carryGot === '' && needCarryOrBorrow === '0') return true;
    return carryGot === needCarryOrBorrow;
  }

  // Primitive 1: EXACT_VALUE (mental, counting, number_input)
  if (type === 'mental' || type === 'counting' || type === 'number_input') {
    const got = v('answer') !== '' ? v('answer') : (v('interactive') !== '' ? v('interactive') : v('value'));
    return tdMatchExactValue_(got, q.answer);
  }

  // Primitive 3: EQUATION_ANSWER (word_problem — D10 hỗ trợ đủ + - × :)
  if (type === 'word_problem') {
    const n1Got = v('n1');
    const n2Got = v('n2');
    const opGot = tdNormOp_(v('op'));
    const opExp = tdNormOp_(q.op);
    if (!n1Got || !n2Got || !opGot || opGot !== opExp) return false;

    const a = Number(n1Got);
    const b = Number(n2Got);
    const exp1 = Number(q.n1);
    const exp2 = Number(q.n2);
    if (!isFinite(a) || !isFinite(b) || !isFinite(exp1) || !isFinite(exp2)) return false;

    const commutative = (opExp === '+' || opExp === '*');
    const operandsOk = commutative
      ? ((a === exp1 && b === exp2) || (a === exp2 && b === exp1))
      : (a === exp1 && b === exp2);

    if (!operandsOk) return false;
    return tdMatchExactValue_(v('sum'), q.answer) && tdMatchExactValue_(v('answer'), q.answer);
  }

  const interactiveGot = v('interactive') !== '' ? v('interactive') : v('answer');
  const expStr = String(q.answer || '').trim();
  if (!interactiveGot || !expStr) return false;

  // Primitive 4 & 5: CHOICE_SET & PAIR_MAP (choice, matching, geometry)
  if (type === 'choice' || type === 'matching' || type === 'geometry') {
    return tdNormSortedList_(interactiveGot) === tdNormSortedList_(expStr);
  }

  // Primitive 6A: SEQUENCE_BUCKET (drag_sort — phân biệt xếp thứ tự vs phân loại nhóm)
  if (type === 'drag_sort') {
    if (expStr.indexOf(':') !== -1) {
      return tdNormBucketOrRowMap_(interactiveGot) === tdNormBucketOrRowMap_(expStr);
    }
    return tdNormOrderedList_(interactiveGot) === tdNormOrderedList_(expStr);
  }

  // Primitive 6B: ROW_MAP (comparison — D7)
  if (type === 'comparison') {
    if (expStr.indexOf(':') !== -1) {
      return tdNormBucketOrRowMap_(interactiveGot) === tdNormBucketOrRowMap_(expStr);
    }
    return tdNormText_(interactiveGot) === tdNormText_(expStr);
  }

  // Primitive 6C / 1: ROW_MAP hoặc EXACT_VALUE (measurement, capacity, weight, pictograph — D8/D8A/D8B/D9)
  if (type === 'measurement' || type === 'capacity' || type === 'weight' || type === 'pictograph' || type === 'interactive') {
    if (expStr.indexOf(':') !== -1 && !tdNormClock_(expStr)) {
      return tdMatchRowMapWithAlt_(interactiveGot, expStr);
    }
    if (expStr.indexOf(',') !== -1) {
      const vcTpl = String((q.visualContract && q.visualContract.publicVariant && q.visualContract.publicVariant.templateId) || '').trim();
      if (vcTpl === 'DIGIT_CARD_TRAY') {
        return tdNormSortedList_(interactiveGot) === tdNormSortedList_(expStr);
      }
    }
    return tdMatchExactValue_(interactiveGot, expStr);
  }

  return false;
}

function tdAppendRowsBatch_(sheet, headers, records) {
  if (!records || !records.length) return;
  const rows = records.map(rec => headers.map(k => (rec[k] !== undefined && rec[k] !== null ? rec[k] : '')));
  sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, headers.length).setValues(rows);
}

/**
 * API Máy chủ: Chấm bài và cộng sao cho MỌI bài học Toán 2 (toan_b1 -> toan_b75).
 * Giữ nguyên ThanhTichMayChu.gs cho Bài 20 legacy; dùng chung 2 sổ 90_Lan_lam_bai & 91_So_sao.
 */
function tdLayBanDoDapAn_(lessonId) {
  const id = String(lessonId || '').trim();
  if (!id) return {};
  try {
    const entry = khoTimEntryBaiHoc_(id, false);
    const revTag = String((entry && (entry.sha256 || entry.version || entry.updatedAt)) || 'v0').slice(0, 16);
    const cache = CacheService.getScriptCache();
    const cacheKey = 'td_ans_v1_' + id + '_' + revTag;
    const hit = cache.get(cacheKey);
    if (hit) {
      try { return JSON.parse(hit); } catch (e) {}
    }
    const fileRel = String((entry && entry.file) || ('data/lessons/' + id + '.json')).replace(/^\/+/, '');
    const jsonUrl = String((entry && entry.rawUrl) || (KHO_GH_RAW_BASE + fileRel)).trim();
    const rawData = khoTaiJsonGitHub_(jsonUrl);
    const rawItems = Array.isArray(rawData)
      ? rawData
      : (Array.isArray(rawData && rawData.questions) ? rawData.questions : []);
    const map = {};
    for (let i = 0; i < rawItems.length; i++) {
      const it = rawItems[i] || {};
      const qid = String(it.question_id || it.id || '').trim();
      const ans = it.answer !== undefined ? it.answer : it.ans;
      if (qid && ans !== undefined && ans !== null && String(ans).trim() !== '') {
        map[qid] = String(ans).trim();
      }
    }
    try {
      const serialized = JSON.stringify(map);
      if (serialized.length < 95000) cache.put(cacheKey, serialized, 300);
    } catch (e) {}
    return map;
  } catch (e) {
    return {};
  }
}

function ghiNhanKetQuaToanDaBai(payload) {
  const lessonId = String(payload && payload.lessonId || '').trim();
  const lv = String(payload && payload.level || '').trim().toUpperCase();
  const attemptId = String(payload && payload.attemptId || '').trim();
  const raw = payload && payload.answers;

  if (!/^toan_b\d{1,3}$/.test(lessonId)) throw Error('Mã bài học không hợp lệ: ' + lessonId);
  if (!/^LV[123]$/.test(lv)) throw Error('Cấp độ không hợp lệ: ' + lv);
  if (!/^[a-zA-Z0-9_-]{12,90}$/.test(attemptId)) throw Error('Mã lượt làm không hợp lệ');
  if (!raw || typeof raw !== 'object' || Array.isArray(raw) || Object.keys(raw).length > TD_MAX_QUESTIONS_PER_SUBMIT) {
    throw Error('Dữ liệu đáp án không hợp lệ');
  }

  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(30000);
  } catch (lockErr) {
    throw Error('Hệ thống đang ghi nhận thành tích khác, vui lòng thử lại sau ít giây.');
  }

  try {
    const profileId = achProfile_();
    const attemptSheet = achS_(ACH_ATTEMPTS, ACH_HEADERS_ATTEMPTS);
    const pointsSheet = achS_(ACH_LEDGER, ACH_HEADERS_LEDGER);
    const old = achRows_(attemptSheet).filter(r => r.profile_id === profileId && r.lesson_id === lessonId && r.level === lv);
    const events = achRows_(pointsSheet).filter(r => r.profile_id === profileId);

    const prior = old.find(x => String(x.attempt_id) === attemptId);
    if (prior) {
      let priorCorrectIds = [];
      try {
        const parsed = JSON.parse(String(prior.correct_ids || '[]'));
        if (Array.isArray(parsed)) {
          priorCorrectIds = parsed.map(String);
        }
      } catch (e) {
        priorCorrectIds = [];
      }

      return {
        ok: true,
        duplicate: true,
        lessonId: lessonId,
        level: lv,
        score: Number(prior.correct),
        total: Number(prior.total),
        correctIds: priorCorrectIds,
        summary: achSummary_(attemptSheet, pointsSheet)
      };
    }

    const data = khoLayBaiHoc_(lessonId);
    const questions = achSelect_(data, lv);
    const ansMap = tdLayBanDoDapAn_(lessonId);
    if (!questions.length) throw Error('Không tìm thấy câu hỏi hợp lệ cho ' + lessonId + ' (' + lv + ')');

    let correct = 0;
    let answered = 0;
    const correctIds = [];

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!Object.prototype.hasOwnProperty.call(raw, q.id)) {
        throw Error('Thiếu dữ liệu câu hỏi: ' + q.id);
      }
      const a = raw[q.id];
      if (!a || typeof a !== 'object' || Array.isArray(a)) throw Error('Đáp án không hợp lệ: ' + q.id);
      const keys = Object.keys(a);
      if (keys.length > TD_MAX_FIELDS_PER_QUESTION) throw Error('Quá nhiều trường đáp án');
      for (let k = 0; k < keys.length; k++) {
        if (String(a[keys[k]] === undefined ? '' : a[keys[k]]).length > TD_MAX_FIELD_LENGTH) {
          throw Error('Độ dài đáp án vượt giới hạn an toàn');
        }
      }
      const filled = keys.some(k => String(a[k] === undefined || a[k] === null ? '' : a[k]).trim() !== '');
      if (filled) answered++;
      const qForGrade = (q.answer !== undefined && String(q.answer).trim() !== '') ? q : Object.assign({}, q, { answer: ansMap[q.id] !== undefined ? ansMap[q.id] : '' });
      if (tdCheckQuestion_(qForGrade, a)) {
        correct++;
        correctIds.push(q.id);
      }
    }

    const now = new Date();
    const nowIso = now.toISOString();
    const lessonTitle = achCut_((data.lesson && data.lesson.title) || ('Bài học ' + lessonId), 120);
    const entry = {
      attempt_id: attemptId,
      at_utc: nowIso,
      profile_id: profileId,
      lesson_id: lessonId,
      level: lv,
      correct: correct,
      total: questions.length,
      answered: answered,
      active_seconds: Math.max(0, Math.min(3600, Math.floor(Number(payload.activeSeconds) || 0))),
      subject: 'Toán',
      title: lessonTitle,
      correct_ids: JSON.stringify(correctIds)
    };
    tdAppendRowsBatch_(attemptSheet, ACH_HEADERS_ATTEMPTS, [entry]);

    const newLedgerRecords = [];
    const queueStar = (eventKey, eventType, delta, note) => {
      if (achFirst_(events, eventKey)) return;
      const rec = {
        event_key: eventKey,
        at_utc: nowIso,
        profile_id: profileId,
        event_type: eventType,
        delta: delta,
        lesson_id: lessonId,
        level: lv,
        attempt_id: attemptId,
        note: note || ''
      };
      events.push(rec);
      newLedgerRecords.push(rec);
    };

    const pct = (correct / questions.length) * 100;
    const oldPct = old.length ? (100 * Number(old[0].correct) / Math.max(1, Number(old[0].total))) : null;

    if (pct >= 70) queueStar('DONE:' + lessonId + ':' + lv, 'level_done', ACH_POINTS[lv] || 15, 'Đạt ít nhất 70%');
    if (correct === questions.length) queueStar('PERFECT:' + lessonId + ':' + lv, 'perfect', 5, 'Đạt 100%');
    if (oldPct !== null && (pct - oldPct) >= 20) {
      queueStar('IMPROVED:' + lessonId + ':' + lv, 'improved', 5, 'Tiến bộ >=20 điểm phần trăm so với lần đầu');
    }
    if (old.length) {
      let firstCorrect = [];
      try { firstCorrect = JSON.parse(String(old[0].correct_ids || '[]')); } catch (e) {}
      if (correctIds.some(qid => firstCorrect.indexOf(qid) === -1)) {
        queueStar('RETRY:' + lessonId + ':' + lv, 'retry_success', 5, 'Sửa đúng câu từng làm sai');
      }
    }
    if (correct > 0) queueStar('DAILY:' + achDay_(now), 'daily', 5, 'Hoạt động học có câu đúng trong ngày');

    if (newLedgerRecords.length > 0) {
      tdAppendRowsBatch_(pointsSheet, ACH_HEADERS_LEDGER, newLedgerRecords);
    }
    SpreadsheetApp.flush();

    return {
      ok: true,
      duplicate: false,
      lessonId: lessonId,
      level: lv,
      score: correct,
      total: questions.length,
      correctIds: correctIds,
      starsAwarded: newLedgerRecords.reduce((s, r) => s + Number(r.delta || 0), 0),
      summary: achSummary_(attemptSheet, pointsSheet)
    };
  } finally {
    try { SpreadsheetApp.flush(); } catch (_) {}
    lock.releaseLock();
  }
}
