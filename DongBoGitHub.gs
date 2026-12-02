/* File: DongBoGitHub.gs */
/**
 * Đồng bộ toàn bộ danh sách bài học từ manifest.json trên GitHub (nhánh data-lessons) về Google Sheets.
 * Chuẩn Enterprise GAS: LockService.waitLock, Batch 2D Array, phá cache CDN (?v=) cho cả manifest lẫn từng bài,
 * tự động bổ sung cột mới (asset_id, D3-D9, puzzle_json), bảo vệ tên tiếng Việt ở tab 03_Nhom_bai.
 */
const CAU_HINH_DONG_BO_GH = {
  MANIFEST_URL: 'https://raw.githubusercontent.com/Nguyennth19/new-lop-2/data-lessons/data/lessons/manifest.json',
  SHEET_BAI_HOC: '01_Bai_hoc',
  SHEET_CAP_DO: '02_Cap_do',
  SHEET_NHOM_BAI: '03_Nhom_bai',
  SHEET_CAU_HOI: '04_Cau_hoi',
  MAX_BAI_MOI_LAN_RUN: 50,
  EP_GHI_LAI_TAT_CA: false
};

const COT_BAT_BUOC_CAU_HOI = [
  'asset_id',
  'visual_intent',
  'puzzle_json',
  'metadata_json',
  'section_title',
  'renderer_id',
  'skill_id',
  'semantic_label',
  'count_unit',
  'exact_quantity',
  'public_variant_json'
];

function dongBoBaiHocTuGitHub() {
  const startMs = Date.now();
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(30000);
  } catch (lockErr) {
    throw new Error('Hệ thống đang đồng bộ ở phiên khác (quá 30 giây chờ khóa). Vui lòng thử lại sau: ' + (lockErr && lockErr.message ? lockErr.message : lockErr));
  }

  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const manifest = taiJsonTuGitHub_(CAU_HINH_DONG_BO_GH.MANIFEST_URL, 'manifest');

    if (!manifest || !Array.isArray(manifest.lessons)) {
      throw new Error('Manifest không hợp lệ hoặc thiếu mảng lessons.');
    }

    const sheetBaiHoc = ss.getSheetByName(CAU_HINH_DONG_BO_GH.SHEET_BAI_HOC);
    const sheetCapDo = ss.getSheetByName(CAU_HINH_DONG_BO_GH.SHEET_CAP_DO);
    const sheetNhomBai = ss.getSheetByName(CAU_HINH_DONG_BO_GH.SHEET_NHOM_BAI);
    const sheetCauHoi = ss.getSheetByName(CAU_HINH_DONG_BO_GH.SHEET_CAU_HOI);

    if (!sheetCauHoi) {
      throw new Error('Không tìm thấy sheet câu hỏi: ' + CAU_HINH_DONG_BO_GH.SHEET_CAU_HOI);
    }

    const props = PropertiesService.getScriptProperties();
    let daCapNhat = 0;
    let boQuaTrungPhienBan = 0;
    let loiBai = 0;

    const danhSach = manifest.lessons.slice(0, CAU_HINH_DONG_BO_GH.MAX_BAI_MOI_LAN_RUN);

    for (let i = 0; i < danhSach.length; i++) {
      const item = danhSach[i];
      const lessonId = String(item.lesson_id || '').trim();
      const versionMoi = String(item.version || '').trim();
      const urlBai = String(item.rawUrl || '').trim();

      if (!lessonId || !urlBai) {
        loiBai++;
        continue;
      }

      const propKey = 'GH_VER_' + lessonId;
      const versionCu = props.getProperty(propKey) || '';

      if (!CAU_HINH_DONG_BO_GH.EP_GHI_LAI_TAT_CA && versionMoi && versionCu === versionMoi) {
        boQuaTrungPhienBan++;
        continue;
      }

      try {
        const questions = taiJsonTuGitHub_(urlBai, versionMoi);
        if (!Array.isArray(questions)) {
          throw new Error('Dữ liệu bài học không phải mảng câu hỏi.');
        }

        ghiCauHoiTheoTenCot_(sheetCauHoi, lessonId, questions);
        dongBoCapDoVaNhomBai_(sheetCapDo, sheetNhomBai, lessonId, questions);
        capNhatTrangThaiBaiHoc_(sheetBaiHoc, lessonId, versionMoi, questions, item);
        SpreadsheetApp.flush();
        xoaCacheBaiHocAnToan_(lessonId);

        if (versionMoi) {
          props.setProperty(propKey, versionMoi);
        }

        daCapNhat++;
        Logger.log('Đã đồng bộ [' + lessonId + '] (' + questions.length + ' câu, v=' + versionMoi + ')');
      } catch (err) {
        loiBai++;
        Logger.log('Lỗi đồng bộ [' + lessonId + ']: ' + (err && err.message ? err.message : err));
      }
    }

    const tongKet = 'Hoàn tất sau ' + (Date.now() - startMs) + 'ms | Cập nhật: ' + daCapNhat +
      ' | Bỏ qua (trùng version): ' + boQuaTrungPhienBan +
      ' | Lỗi: ' + loiBai;
    Logger.log('=== ' + tongKet + ' ===');
    return tongKet;
  } finally {
    try {
      SpreadsheetApp.flush();
    } catch (_) {}
    lock.releaseLock();
  }
}

function taiJsonTuGitHub_(url, cacheBustTag) {
  let targetUrl = String(url || '').trim();
  if (targetUrl.indexOf('raw.githubusercontent.com') !== -1) {
    const sep = targetUrl.indexOf('?') === -1 ? '?' : '&';
    const bustToken = (cacheBustTag ? String(cacheBustTag) : 'cdn') + '_' + Date.now();
    targetUrl = targetUrl + sep + 'v=' + encodeURIComponent(bustToken);
  }
  const token = PropertiesService.getScriptProperties().getProperty('GITHUB_TOKEN');
  const options = {
    method: 'get',
    muteHttpExceptions: true,
    headers: { 'Accept': 'application/vnd.github.v3.raw' }
  };
  if (token) {
    options.headers['Authorization'] = 'Bearer ' + token;
  }

  const res = UrlFetchApp.fetch(targetUrl, options);
  const code = res.getResponseCode();
  if (code < 200 || code >= 300) {
    throw new Error('HTTP ' + code + ' khi tải ' + targetUrl);
  }
  return JSON.parse(res.getContentText('UTF-8'));
}

function ghiCauHoiTheoTenCot_(sheet, lessonId, questions) {
  let lastCol = sheet.getLastColumn();
  if (lastCol < 1) throw new Error('Sheet ' + sheet.getName() + ' chưa có dòng tiêu đề cột.');

  let headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(h => String(h || '').trim());
  const colLessonId = headers.indexOf('lesson_id');
  if (colLessonId === -1) throw new Error('Sheet ' + sheet.getName() + ' thiếu cột "lesson_id".');

  const missingCols = COT_BAT_BUOC_CAU_HOI.filter(col => headers.indexOf(col) === -1);
  if (missingCols.length > 0) {
    sheet.getRange(1, lastCol + 1, 1, missingCols.length).setValues([missingCols]);
    headers = headers.concat(missingCols);
    lastCol = headers.length;
  }

  const lastRow = sheet.getLastRow();
  const rowsGiuLai = [];

  if (lastRow > 1) {
    let oldData = sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();
    for (let r = 0; r < oldData.length; r++) {
      if (String(oldData[r][colLessonId] || '').trim() !== lessonId) {
        rowsGiuLai.push(oldData[r]);
      }
    }
    oldData = null;
  }

  const newRows = questions.map((q, idx) => {
    const row = new Array(lastCol).fill('');
    for (let c = 0; c < headers.length; c++) {
      const colName = headers[c];
      if (!colName) continue;
      let val = q[colName];
      if (colName === 'lesson_id' && (val === undefined || val === null || val === '')) val = lessonId;
      if (colName === 'order' && (val === undefined || val === null || val === '')) val = idx + 1;
      if (typeof val === 'object' && val !== null) val = JSON.stringify(val);
      row[c] = val === undefined || val === null ? '' : val;
    }
    return row;
  });

  const finalRows = rowsGiuLai.concat(newRows);
  if (lastRow > 1) sheet.getRange(2, 1, lastRow - 1, lastCol).clearContent();
  if (finalRows.length > 0) sheet.getRange(2, 1, finalRows.length, lastCol).setValues(finalRows);
}

function dongBoCapDoVaNhomBai_(sheetCapDo, sheetNhomBai, lessonId, questions) {
  const lvMeta = {
    LV1: { name: 'Học kiến thức', source_role: 'Sách giáo khoa' },
    LV2: { name: 'Luyện tập', source_role: 'Sách bài tập' },
    LV3: { name: 'Vận dụng nâng cao', source_role: 'Sách tham khảo' }
  };

  const lvOrder = ['LV1', 'LV2', 'LV3'];
  const lvCounts = { LV1: 0, LV2: 0, LV3: 0 };
  const secMap = {};

  for (let i = 0; i < questions.length; i++) {
    const q = questions[i];
    const lv = String(q.level || 'LV1').trim().toUpperCase();
    const normLv = lvMeta[lv] ? lv : 'LV1';
    lvCounts[normLv] = (lvCounts[normLv] || 0) + 1;

    const levelId = lessonId + '_' + normLv.toLowerCase();
    const secId = String(q.section_id || (levelId + '_sec1')).trim();
    if (!secMap[secId]) {
      const cleanName = String(q.section_title || q.group || '').trim();
      secMap[secId] = {
        section_id: secId,
        lesson_id: lessonId,
        level_id: levelId,
        level: normLv,
        name: cleanName,
        question_type: String(q.type || 'fill_in').trim(),
        question_count: 0
      };
    }
    secMap[secId].question_count++;
  }

  if (sheetCapDo && sheetCapDo.getLastColumn() > 0) {
    const lastCol = sheetCapDo.getLastColumn();
    const headers = sheetCapDo.getRange(1, 1, 1, lastCol).getValues()[0].map(h => String(h || '').trim());
    const colLesson = headers.indexOf('lesson_id');
    if (colLesson !== -1) {
      const lastRow = sheetCapDo.getLastRow();
      const keep = [];
      if (lastRow > 1) {
        let old = sheetCapDo.getRange(2, 1, lastRow - 1, lastCol).getValues();
        for (let r = 0; r < old.length; r++) {
          if (String(old[r][colLesson] || '').trim() !== lessonId) keep.push(old[r]);
        }
        old = null;
      }

      const addLevels = [];
      for (let k = 0; k < lvOrder.length; k++) {
        const lv = lvOrder[k];
        if (!lvCounts[lv]) continue;
        const levelId = lessonId + '_' + lv.toLowerCase();
        const secCount = Object.keys(secMap).filter(s => secMap[s].level_id === levelId).length;
        const obj = {
          level_id: levelId,
          lesson_id: lessonId,
          level: lv,
          name: lvMeta[lv].name,
          source_role: lvMeta[lv].source_role,
          section_count: secCount,
          question_count: lvCounts[lv]
        };
        addLevels.push(headers.map(h => (obj[h] !== undefined ? obj[h] : '')));
      }

      const allLv = keep.concat(addLevels);
      if (lastRow > 1) sheetCapDo.getRange(2, 1, lastRow - 1, lastCol).clearContent();
      if (allLv.length > 0) sheetCapDo.getRange(2, 1, allLv.length, lastCol).setValues(allLv);
    }
  }

  if (sheetNhomBai && sheetNhomBai.getLastColumn() > 0) {
    const lastCol = sheetNhomBai.getLastColumn();
    const headers = sheetNhomBai.getRange(1, 1, 1, lastCol).getValues()[0].map(h => String(h || '').trim());
    const colLevelId = headers.indexOf('level_id');
    const colLessonId = headers.indexOf('lesson_id');
    const colSecId = headers.indexOf('section_id');
    const colName = headers.indexOf('name');
    const prefix = lessonId + '_';

    const lastRow = sheetNhomBai.getLastRow();
    const keep = [];
    const oldNames = {};
    if (lastRow > 1) {
      let old = sheetNhomBai.getRange(2, 1, lastRow - 1, lastCol).getValues();
      for (let r = 0; r < old.length; r++) {
        const rLesson = colLessonId !== -1 ? String(old[r][colLessonId] || '').trim() : '';
        const rLevel = colLevelId !== -1 ? String(old[r][colLevelId] || '').trim() : '';
        const rSec = colSecId !== -1 ? String(old[r][colSecId] || '').trim() : '';
        const rName = colName !== -1 ? String(old[r][colName] || '').trim() : '';
        const isCurrent = (rLesson === lessonId) || (rLevel.indexOf(prefix) === 0);
        if (!isCurrent) {
          keep.push(old[r]);
        } else if (rSec && rName && !/^toan_bd+/i.test(rName)) {
          oldNames[rSec] = rName;
        }
      }
      old = null;
    }

    const addSecs = Object.keys(secMap).map((secId, idx) => {
      const fallbackTitle = oldNames[secId] || ('Bài ' + (idx + 1));
      const finalName = secMap[secId].name || fallbackTitle;
      const item = Object.assign({ order: idx + 1 }, secMap[secId], { name: finalName });
      return headers.map(h => (item[h] !== undefined ? item[h] : ''));
    });

    const allSec = keep.concat(addSecs);
    if (lastRow > 1) sheetNhomBai.getRange(2, 1, lastRow - 1, lastCol).clearContent();
    if (allSec.length > 0) sheetNhomBai.getRange(2, 1, allSec.length, lastCol).setValues(allSec);
  }
}

function capNhatTrangThaiBaiHoc_(sheetBaiHoc, lessonId, versionHash, questions, manifestItem) {
  if (!sheetBaiHoc || sheetBaiHoc.getLastRow() < 2) return;
  const soCau = Array.isArray(questions) ? questions.length : 0;

  const lvOrder = ['LV1', 'LV2', 'LV3'];
  const lvPresent = {};
  for (let i = 0; i < soCau; i++) {
    const lv = String((questions[i] && questions[i].level) || '').trim().toUpperCase();
    if (lvOrder.indexOf(lv) !== -1) lvPresent[lv] = true;
  }
  const levelsStr = lvOrder.filter(lv => lvPresent[lv]).join('/');

  let lastCol = sheetBaiHoc.getLastColumn();
  let headers = sheetBaiHoc.getRange(1, 1, 1, lastCol).getValues()[0].map(h => String(h || '').trim());
  const colId = headers.indexOf('lesson_id');
  if (colId === -1) return;

  if (manifestItem && manifestItem.visual_renderer_policy_json && headers.indexOf('visual_renderer_policy_json') === -1) {
    sheetBaiHoc.getRange(1, lastCol + 1, 1, 1).setValues([['visual_renderer_policy_json']]);
    headers = headers.concat(['visual_renderer_policy_json']);
    lastCol = headers.length;
  }

  const colLevels = headers.indexOf('levels');
  const colVersion = headers.indexOf('version');
  const colCount = headers.indexOf('question_count');
  const colSynced = headers.indexOf('synced_at');
  const colQaStatus = headers.indexOf('qa_status');
  const colStatus = headers.indexOf('status');
  const colPolicy = headers.indexOf('visual_renderer_policy_json');

  const data = sheetBaiHoc.getRange(2, 1, sheetBaiHoc.getLastRow() - 1, lastCol).getValues();
  const b20Row = data.find(r => String(r[colId] || '').trim() === 'toan_b20');

  let activeQaStatusSample = 'Chưa đối chiếu SGK';
  if (colQaStatus !== -1 && b20Row && String(b20Row[colQaStatus] || '').trim()) {
    activeQaStatusSample = String(b20Row[colQaStatus]).trim();
  }

  let activeStatusSample = '';
  if (colStatus !== -1 && b20Row && String(b20Row[colStatus] || '').trim()) {
    activeStatusSample = String(b20Row[colStatus]).trim();
  }

  for (let i = 0; i < data.length; i++) {
    if (String(data[i][colId] || '').trim() === lessonId) {
      const row = data[i].slice();
      if (colLevels !== -1 && levelsStr) row[colLevels] = levelsStr;
      if (colVersion !== -1) row[colVersion] = versionHash;
      if (colCount !== -1) row[colCount] = soCau;
      if (colSynced !== -1) row[colSynced] = new Date();
      if (colPolicy !== -1 && manifestItem && manifestItem.visual_renderer_policy_json) {
        row[colPolicy] = typeof manifestItem.visual_renderer_policy_json === 'string'
          ? manifestItem.visual_renderer_policy_json
          : JSON.stringify(manifestItem.visual_renderer_policy_json);
      }

      if (colQaStatus !== -1) {
        const curQa = String(row[colQaStatus] || '').trim();
        if (!curQa || curQa === 'Chưa biên soạn') row[colQaStatus] = activeQaStatusSample;
      }
      if (colStatus !== -1 && activeStatusSample) {
        const curSt = String(row[colStatus] || '').trim();
        if (!curSt || curSt === 'Chưa biên soạn') row[colStatus] = activeStatusSample;
      }
      sheetBaiHoc.getRange(i + 2, 1, 1, lastCol).setValues([row]);
      break;
    }
  }
}

function xoaCacheBaiHocAnToan_(lessonId) {
  try {
    if (typeof khoLamMoiBai_ === 'function') {
      khoLamMoiBai_(lessonId);
    }
  } catch (e) {
    Logger.log('Lưu ý khi gọi khoLamMoiBai_: ' + e.message);
  }
  try {
    const keys = [
      'BAI_HOC_' + lessonId,
      'kho_bai_g6_v3_visual_display_only_' + lessonId
    ];
    if (typeof KHO_BAI_HOC_VERSION !== 'undefined' && KHO_BAI_HOC_VERSION) {
      const verKey = 'kho_bai_' + KHO_BAI_HOC_VERSION + '_' + lessonId;
      if (keys.indexOf(verKey) === -1) keys.push(verKey);
    }
    CacheService.getScriptCache().removeAll(keys);
    CacheService.getScriptCache().remove('kho_lo_trinh_v1');
  } catch (e) {
    Logger.log('Lưu ý khi xóa ScriptCache: ' + e.message);
  }
}
