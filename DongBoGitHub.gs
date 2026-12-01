/* File: DongBoGitHub.gs */
/**
 * Đồng bộ toàn bộ danh sách bài học từ manifest.json trên GitHub (nhánh data-lessons) về Google Sheets.
 * Tự động cập nhật đồng bộ cả 4 tab: 04_Cau_hoi, 02_Cap_do, 03_Nhom_bai, 01_Bai_hoc và xóa cache.
 * Chuẩn Enterprise GAS: LockService, Batch 2D Array, tự động bổ sung cột mới (asset_id, visual_intent, puzzle_json).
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
  'section_title'
];

function dongBoBaiHocTuGitHub() {
  const startMs = Date.now();
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) {
    throw new Error('Hệ thống đang đồng bộ ở phiên khác. Vui lòng thử lại sau 30 giây.');
  }

  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const manifest = taiJsonTuGitHub_(CAU_HINH_DONG_BO_GH.MANIFEST_URL);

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
        Logger.log('Bỏ qua mục thiếu lesson_id hoặc rawUrl ở vị trí ' + i);
        continue;
      }

      const propKey = 'GH_VER_' + lessonId;
      const versionCu = props.getProperty(propKey) || '';

      if (!CAU_HINH_DONG_BO_GH.EP_GHI_LAI_TAT_CA && versionMoi && versionCu === versionMoi) {
        boQuaTrungPhienBan++;
        Logger.log('Bỏ qua [' + lessonId + '] — trùng phiên bản (' + versionMoi + ')');
        continue;
      }

      try {
        const questions = taiJsonTuGitHub_(urlBai);
        if (!Array.isArray(questions)) {
          throw new Error('Dữ liệu bài học không phải mảng câu hỏi.');
        }

        ghiCauHoiTheoTenCot_(sheetCauHoi, lessonId, questions);
        dongBoCapDoVaNhomBai_(sheetCapDo, sheetNhomBai, lessonId, questions);
        capNhatTrangThaiBaiHoc_(sheetBaiHoc, lessonId, versionMoi, questions);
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
    lock.releaseLock();
  }
}

function taiJsonTuGitHub_(url) {
  const token = PropertiesService.getScriptProperties().getProperty('GITHUB_TOKEN');
  const options = {
    method: 'get',
    muteHttpExceptions: true,
    headers: { 'Accept': 'application/vnd.github.v3.raw' }
  };
  if (token) {
    options.headers['Authorization'] = 'Bearer ' + token;
  }

  const res = UrlFetchApp.fetch(url, options);
  const code = res.getResponseCode();
  if (code < 200 || code >= 300) {
    throw new Error('HTTP ' + code + ' khi tải ' + url);
  }
  return JSON.parse(res.getContentText('UTF-8'));
}

function ghiCauHoiTheoTenCot_(sheet, lessonId, questions) {
  let lastCol = sheet.getLastColumn();
  if (lastCol < 1) throw new Error('Sheet ' + sheet.getName() + ' chưa có dòng tiêu đề cột.');

  let headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(h => String(h || '').trim());
  const colLessonId = headers.indexOf('lesson_id');
  if (colLessonId === -1) throw new Error('Sheet ' + sheet.getName() + ' thiếu cột "lesson_id".');

  // Tự động bổ sung các cột chuẩn (asset_id, visual_intent, puzzle_json...) nếu sheet chưa có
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
      secMap[secId] = {
        section_id: secId,
        lesson_id: lessonId,
        level_id: levelId,
        level: normLv,
        name: String(q.section_title || q.group || secId).trim(),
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
        const old = sheetCapDo.getRange(2, 1, lastRow - 1, lastCol).getValues();
        for (let r = 0; r < old.length; r++) {
          if (String(old[r][colLesson] || '').trim() !== lessonId) keep.push(old[r]);
        }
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
    const prefix = lessonId + '_';

    const lastRow = sheetNhomBai.getLastRow();
    const keep = [];
    if (lastRow > 1) {
      const old = sheetNhomBai.getRange(2, 1, lastRow - 1, lastCol).getValues();
      for (let r = 0; r < old.length; r++) {
        const rLesson = colLessonId !== -1 ? String(old[r][colLessonId] || '').trim() : '';
        const rLevel = colLevelId !== -1 ? String(old[r][colLevelId] || '').trim() : '';
        const isCurrent = (rLesson === lessonId) || (rLevel.indexOf(prefix) === 0);
        if (!isCurrent) keep.push(old[r]);
      }
    }

    const addSecs = Object.keys(secMap).map((secId, idx) => {
      const item = Object.assign({ order: idx + 1 }, secMap[secId]);
      return headers.map(h => (item[h] !== undefined ? item[h] : ''));
    });

    const allSec = keep.concat(addSecs);
    if (lastRow > 1) sheetNhomBai.getRange(2, 1, lastRow - 1, lastCol).clearContent();
    if (allSec.length > 0) sheetNhomBai.getRange(2, 1, allSec.length, lastCol).setValues(allSec);
  }
}

function capNhatTrangThaiBaiHoc_(sheetBaiHoc, lessonId, versionHash, questions) {
  if (!sheetBaiHoc || sheetBaiHoc.getLastRow() < 2) return;
  const soCau = Array.isArray(questions) ? questions.length : 0;

  const lvOrder = ['LV1', 'LV2', 'LV3'];
  const lvPresent = {};
  for (let i = 0; i < soCau; i++) {
    const lv = String((questions[i] && questions[i].level) || '').trim().toUpperCase();
    if (lvOrder.indexOf(lv) !== -1) lvPresent[lv] = true;
  }
  const levelsStr = lvOrder.filter(lv => lvPresent[lv]).join('/');

  const lastCol = sheetBaiHoc.getLastColumn();
  const headers = sheetBaiHoc.getRange(1, 1, 1, lastCol).getValues()[0].map(h => String(h || '').trim());
  const colId = headers.indexOf('lesson_id');
  if (colId === -1) return;

  const colLevels = headers.indexOf('levels');
  const colVersion = headers.indexOf('version');
  const colCount = headers.indexOf('question_count');
  const colSynced = headers.indexOf('synced_at');
  const colQaStatus = headers.indexOf('qa_status');
  const colStatus = headers.indexOf('status');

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
    CacheService.getScriptCache().remove('BAI_HOC_' + lessonId);
  } catch (e) {}
}