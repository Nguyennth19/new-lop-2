/**
 * Đồng bộ toàn bộ danh sách bài học từ manifest.json trên GitHub (nhánh data-lessons) về Google Sheets.
 * Không đặt dấu '_' cuối tên hàm để hiển thị sẵn trên thanh chọn hàm của Apps Script Editor.
 */
const CAU_HINH_DONG_BO_GH = {
  MANIFEST_URL: 'https://raw.githubusercontent.com/Nguyennth19/new-lop-2/data-lessons/data/lessons/manifest.json',
  SHEET_CAU_HOI: '04_Cau_hoi',
  SHEET_BAI_HOC: '01_Bai_hoc',
  MAX_BAI_MOI_LAN_RUN: 50,
  EP_GHI_LAI_TAT_CA: false
};

function dongBoBaiHocTuGitHub() {
  const startMs = Date.now();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const manifest = taiJsonTuGitHub_(CAU_HINH_DONG_BO_GH.MANIFEST_URL);

  if (!manifest || !Array.isArray(manifest.lessons)) {
    throw new Error('Manifest không hợp lệ hoặc thiếu mảng lessons.');
  }

  const sheetCauHoi = ss.getSheetByName(CAU_HINH_DONG_BO_GH.SHEET_CAU_HOI);
  if (!sheetCauHoi) {
    throw new Error('Không tìm thấy sheet câu hỏi: ' + CAU_HINH_DONG_BO_GH.SHEET_CAU_HOI);
  }

  const sheetBaiHoc = ss.getSheetByName(CAU_HINH_DONG_BO_GH.SHEET_BAI_HOC);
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
      Logger.log('❌ Bỏ qua mục thiếu lesson_id hoặc rawUrl ở vị trí ' + i);
      continue;
    }

    const propKey = 'GH_VER_' + lessonId;
    const versionCu = props.getProperty(propKey) || '';

    if (!CAU_HINH_DONG_BO_GH.EP_GHI_LAI_TAT_CA && versionMoi && versionCu === versionMoi) {
      boQuaTrungPhienBan++;
      Logger.log('⏭️ Bỏ qua [' + lessonId + '] — trùng phiên bản (' + versionMoi + ')');
      continue;
    }

    try {
      const questions = taiJsonTuGitHub_(urlBai);
      if (!Array.isArray(questions)) {
        throw new Error('Dữ liệu bài học không phải mảng câu hỏi.');
      }

      ghiCauHoiTheoTenCot_(sheetCauHoi, lessonId, questions);
      capNhatTrangThaiBaiHoc_(sheetBaiHoc, lessonId, versionMoi, questions.length);
      xoaCacheBaiHocAnToan_(lessonId);

      if (versionMoi) {
        props.setProperty(propKey, versionMoi);
      }

      daCapNhat++;
      Logger.log('✅ Đã đồng bộ [' + lessonId + '] (' + questions.length + ' câu, v=' + versionMoi + ')');
    } catch (err) {
      loiBai++;
      Logger.log('❌ Lỗi đồng bộ [' + lessonId + ']: ' + err.message);
    }
  }

  const giay = ((Date.now() - startMs) / 1000).toFixed(1);
  const tongKet =
    'Hoàn tất trong ' + giay + 's | Đã cập nhật: ' + daCapNhat +
    ' | Bỏ qua (trùng version): ' + boQuaTrungPhienBan +
    ' | Lỗi: ' + loiBai;
  Logger.log('=== ' + tongKet + ' ===');
  return tongKet;
}

function taiJsonTuGitHub_(url) {
  const token = PropertiesService.getScriptProperties().getProperty('GITHUB_TOKEN');
  const options = {
    method: 'get',
    muteHttpExceptions: true,
    headers: {
      'Accept': 'application/vnd.github.v3.raw'
    }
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
  const lastCol = sheet.getLastColumn();
  if (lastCol < 1) {
    throw new Error('Sheet ' + sheet.getName() + ' chưa có dòng tiêu đề cột.');
  }

  const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(h => String(h || '').trim());
  const colLessonId = headers.indexOf('lesson_id');
  if (colLessonId === -1) {
    throw new Error('Sheet ' + sheet.getName() + ' thiếu cột "lesson_id".');
  }

  const lastRow = sheet.getLastRow();
  const rowsGiuLai = [];

  if (lastRow > 1) {
    const oldData = sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();
    for (let r = 0; r < oldData.length; r++) {
      const currentLesson = String(oldData[r][colLessonId] || '').trim();
      if (currentLesson !== lessonId) {
        rowsGiuLai.push(oldData[r]);
      }
    }
  }

  const newRows = questions.map((q, idx) => {
    const row = new Array(lastCol).fill('');
    for (let c = 0; c < headers.length; c++) {
      const colName = headers[c];
      if (!colName) continue;

      let val = q[colName];
      if (colName === 'lesson_id' && (val === undefined || val === null || val === '')) {
        val = lessonId;
      }
      if (colName === 'order' && (val === undefined || val === null || val === '')) {
        val = idx + 1;
      }
      if (typeof val === 'object' && val !== null) {
        val = JSON.stringify(val);
      }
      row[c] = val === undefined || val === null ? '' : val;
    }
    return row;
  });

  const finalRows = rowsGiuLai.concat(newRows);

  if (lastRow > 1) {
    sheet.getRange(2, 1, lastRow - 1, lastCol).clearContent();
  }
  if (finalRows.length > 0) {
    sheet.getRange(2, 1, finalRows.length, lastCol).setValues(finalRows);
  }
}

function capNhatTrangThaiBaiHoc_(sheetBaiHoc, lessonId, versionHash, soCau) {
  if (!sheetBaiHoc || sheetBaiHoc.getLastRow() < 2) return;
  const lastCol = sheetBaiHoc.getLastColumn();
  const headers = sheetBaiHoc.getRange(1, 1, 1, lastCol).getValues()[0].map(h => String(h || '').trim());
  const colId = headers.indexOf('lesson_id');
  if (colId === -1) return;

  const colVersion = headers.indexOf('version');
  const colCount = headers.indexOf('question_count');
  const colSynced = headers.indexOf('synced_at');

  const data = sheetBaiHoc.getRange(2, 1, sheetBaiHoc.getLastRow() - 1, lastCol).getValues();
  for (let i = 0; i < data.length; i++) {
    if (String(data[i][colId] || '').trim() === lessonId) {
      const rowNum = i + 2;
      if (colVersion !== -1) sheetBaiHoc.getRange(rowNum, colVersion + 1).setValue(versionHash);
      if (colCount !== -1) sheetBaiHoc.getRange(rowNum, colCount + 1).setValue(soCau);
      if (colSynced !== -1) sheetBaiHoc.getRange(rowNum, colSynced + 1).setValue(new Date());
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
  } catch (e) {
    // Bỏ qua nếu không dùng key này
  }
}