/* File: DongBoGitHub.gs */
/**
 * Đồng bộ toàn bộ danh sách bài học từ manifest.json trên GitHub (nhánh data-lessons) về Google Sheets
 * theo kiến trúc In-Memory Batch Merge (đọc 1 lần -> gộp RAM -> ghi setValues() 1 lần duy nhất mỗi tab)
 * nhằm đạt hiệu năng cao cho toàn bộ 75 bài Toán 2 dưới giới hạn 6 phút của GAS.
 *
 * Chuẩn Enterprise GAS V8: var toàn cục, LockService.waitLock(30000), phá cache CDN (?v=),
 * căn khớp tuyệt đối schema 9 tab (ACH_HEADERS_LEDGER / PH_NOTE_HEADERS) và ghi Audit Log vào Log_HeThong.
 */
var CAU_HINH_DONG_BO_GH = {
  MANIFEST_URL: 'https://raw.githubusercontent.com/Nguyennth19/new-lop-2/data-lessons/data/lessons/manifest.json',
  SHEET_BAI_HOC: '01_Bai_hoc',
  SHEET_CAP_DO: '02_Cap_do',
  SHEET_NHOM_BAI: '03_Nhom_bai',
  SHEET_CAU_HOI: '04_Cau_hoi',
  SHEET_CAU_HINH: '05_Cau_hinh',
  SHEET_LAN_LAM_BAI: '90_Lan_lam_bai',
  SHEET_SO_SAO: '91_So_sao',
  SHEET_GHI_CHU_PH: '92_Ghi_chu_phu_huynh',
  SHEET_LOG_HE_THONG: 'Log_HeThong',
  TEN_FILE_CHINH_CHUAN: 'KIDLEARN_TOAN2_RUNTIME_DB_75_BAI',
  DOI_TEN_FILE_CHINH: true,
  TONG_SO_BAI_CHUONG_TRINH: 75,
  MAX_BAI_MOI_LAN_RUN: 75,
  EP_GHI_LAI_TAT_CA: false
};

var DANH_SACH_9_TAB_CHUAN = [
  '01_Bai_hoc',
  '02_Cap_do',
  '03_Nhom_bai',
  '04_Cau_hoi',
  '05_Cau_hinh',
  '90_Lan_lam_bai',
  '91_So_sao',
  '92_Ghi_chu_phu_huynh',
  'Log_HeThong'
];

var COT_CHUAN_01_BAI_HOC = [
  'lesson_id', 'subject', 'grade', 'volume', 'lesson_number', 'title',
  'levels', 'version', 'question_count', 'synced_at', 'qa_status', 'status',
  'chapter_title', 'visual_renderer_policy_json'
];

var COT_CHUAN_02_CAP_DO = [
  'level_id', 'lesson_id', 'level', 'name', 'source_role',
  'section_count', 'question_count'
];

var COT_CHUAN_03_NHOM_BAI = [
  'section_id', 'lesson_id', 'level_id', 'level', 'order',
  'name', 'question_type', 'question_count'
];

var COT_CHUAN_04_CAU_HOI_30 = [
  'question_id', 'lesson_id', 'level', 'section_id', 'order', 'label', 'type',
  'prompt', 'n1', 'op', 'n2', 'answer', 'unit', 'group', 'theme', 'summary',
  'solution_prompt', 'tts', 'svg', 'puzzle_json', 'metadata_json', 'asset_id',
  'visual_intent', 'section_title', 'renderer_id', 'skill_id', 'semantic_label',
  'count_unit', 'exact_quantity', 'public_variant_json'
];

var COT_BAT_BUOC_CAU_HOI = [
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

var COT_CHUAN_05_CAU_HINH = ['setting', 'value', 'description'];
var COT_CHUAN_90_LAN_LAM_BAI = [
  'attempt_id', 'at_utc', 'profile_id', 'lesson_id', 'level',
  'correct', 'total', 'answered', 'active_seconds', 'subject', 'title', 'correct_ids'
];
var COT_CHUAN_91_SO_SAO = [
  'event_key', 'at_utc', 'profile_id', 'event_type', 'delta',
  'lesson_id', 'level', 'attempt_id', 'note'
];
var COT_CHUAN_92_GHI_CHU_PH = ['note_id', 'at_utc', 'profile_id', 'content'];
var COT_CHUAN_LOG_HE_THONG = ['timestamp_vn', 'timestamp_utc', 'user_email', 'action', 'module', 'status', 'detail_json'];

var COT_TRUNG_NGHIA_CO_THE_DON = {
  '01_Bai_hoc': ['lesson_no', 'source_note', 'curriculum_topic', 'week_no', 'book_pages', 'owner_note'],
  '02_Cap_do': ['pedagogy_goal', 'target_accuracy', 'time_budget_sec', 'reward_stars', 'unlock_rule', 'hint_policy', 'retry_policy', 'review_status', 'updated_at', 'reviewer'],
  '05_Cau_hinh': ['key', 'updated_at'],
  '91_So_sao': ['star_id', 'reason', 'stars'],
  '92_Ghi_chu_phu_huynh': ['author', 'lesson_id', 'status']
};

/**
 * 1. DỌN CỘT THỪA TRÙNG NGHĨA TRÊN 5 TAB (CHỈ XÓA CỘT RỖNG 100% DỮ LIỆU — ZERO DATA LOSS)
 */
function donCotThua9TabSheet75Bai() {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(30000);
  } catch (lockErr) {
    throw new Error('Không thể khóa luồng dọn cột thừa: ' + (lockErr && lockErr.message ? lockErr.message : lockErr));
  }

  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const report = {};

    Object.keys(COT_TRUNG_NGHIA_CO_THE_DON).forEach(sheetName => {
      const sh = ss.getSheetByName(sheetName);
      if (!sh || sh.getLastColumn() < 1) return;
      const targets = COT_TRUNG_NGHIA_CO_THE_DON[sheetName];
      const lastRow = sh.getLastRow();
      const lastCol = sh.getLastColumn();
      const allValues = sh.getRange(1, 1, Math.max(1, lastRow), lastCol).getValues();
      const headers = allValues[0].map(h => String(h || '').trim());
      const removed = [];
      const skippedNonEmpty = [];

      for (let c = lastCol - 1; c >= 0; c--) {
        const name = headers[c];
        if (targets.indexOf(name) === -1) continue;
        let hasData = false;
        for (let r = 1; r < allValues.length; r++) {
          if (String(allValues[r][c] === undefined || allValues[r][c] === null ? '' : allValues[r][c]).trim() !== '') {
            hasData = true;
            break;
          }
        }
        if (hasData) {
          skippedNonEmpty.push(name);
        } else {
          sh.deleteColumn(c + 1);
          removed.push(name);
        }
      }
      report[sheetName] = { removed: removed.reverse(), skippedNonEmpty: skippedNonEmpty };
    });

    ghiLogHeThong_(ss, 'CLEAN_REDUNDANT_EMPTY_COLUMNS', 'DatabaseSchema', 'SUCCESS', report);
    SpreadsheetApp.flush();
    Logger.log('=== KẾT QUẢ DỌN CỘT THỪA RỖNG TRÊN 9 TAB ===');
    Logger.log(JSON.stringify(report, null, 2));
    return report;
  } finally {
    try { SpreadsheetApp.flush(); } catch (_) {}
    lock.releaseLock();
  }
}

/**
 * 2. CHẠY THỬ (DRY-RUN) KIỂM KÊ CÁC TAB TRƯỚC KHI ARCHIVE
 */
function xemTruocDonDepSheet75Bai() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const allSheets = ss.getSheets();
  const giuLai = [];
  const tachArchive = [];

  for (let i = 0; i < allSheets.length; i++) {
    const sh = allSheets[i];
    const name = sh.getName();
    const info = { name: name, rows: sh.getLastRow(), cols: sh.getLastColumn() };
    if (DANH_SACH_9_TAB_CHUAN.indexOf(name) !== -1) giuLai.push(info);
    else tachArchive.push(info);
  }

  const thieuTab = DANH_SACH_9_TAB_CHUAN.filter(t => !ss.getSheetByName(t));
  const baoCao = {
    spreadsheetName: ss.getName(),
    tongSoTabHienTai: allSheets.length,
    soTabGiuLai: giuLai.length,
    soTabSeTachSangArchive: tachArchive.length,
    danhSachTabTachArchive: tachArchive,
    danhSachTabGiuLai: giuLai,
    danhSachTabSeTaoMoi: thieuTab
  };

  Logger.log('=== BÁO CÁO KIỂM KÊ TRƯỚC KHI DỌN DẸP & CHUẨN HÓA 9 TAB ===');
  Logger.log(JSON.stringify(baoCao, null, 2));
  return baoCao;
}

/**
 * 3. CHUẨN HÓA 9 TAB & TÁCH ARCHIVE AN TOÀN
 */
function chuanHoaVaArchiveSheet75Bai() {
  const startMs = Date.now();
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(30000);
  } catch (lockErr) {
    throw new Error('Không thể khóa luồng để chuẩn hóa Sheet (quá 30 giây chờ): ' + (lockErr && lockErr.message ? lockErr.message : lockErr));
  }

  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const stamp = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyyMMdd_HHmmss');
    const allSheets = ss.getSheets();
    const legacySheets = allSheets.filter(sh => DANH_SACH_9_TAB_CHUAN.indexOf(sh.getName()) === -1);

    const backupName = 'BACKUP_TRUOC_CHUAN_HOA_' + stamp;
    const backupCopy = ss.copy(backupName);
    diChuyenFileVaoThuMucCha_(ss.getId(), backupCopy.getId());

    let archiveUrl = '';
    let archiveName = '';
    const archivedSummary = [];

    if (legacySheets.length > 0) {
      archiveName = 'ARCHIVE_STAGING_TOAN2_' + stamp;
      const archiveSs = SpreadsheetApp.create(archiveName);
      archiveUrl = archiveSs.getUrl();
      diChuyenFileVaoThuMucCha_(ss.getId(), archiveSs.getId());

      const defaultSheet = archiveSs.getSheets()[0];
      defaultSheet.setName('00_Muc_Luc_Archive');

      for (let i = 0; i < legacySheets.length; i++) {
        const srcSheet = legacySheets[i];
        const origName = srcSheet.getName();
        const srcRows = srcSheet.getLastRow();
        const srcCols = srcSheet.getLastColumn();

        const copied = srcSheet.copyTo(archiveSs);
        copied.setName(origName);
        SpreadsheetApp.flush();

        const dstRows = copied.getLastRow();
        const dstCols = copied.getLastColumn();
        if (srcRows !== dstRows || srcCols !== dstCols) {
          throw new Error('DỪNG KHẨN CẤP: Đối soát tab "' + origName + '" không khớp. Chưa xóa tab gốc!');
        }
        archivedSummary.push([i + 1, origName, srcRows, srcCols, stamp, ss.getName()]);
      }

      const mucLucRows = [
        ['STT', 'Tên tab gốc', 'Số dòng', 'Số cột', 'Thời điểm Archive', 'Nguồn file vận hành']
      ].concat(archivedSummary);
      defaultSheet.getRange(1, 1, mucLucRows.length, 6).setValues(mucLucRows);
      defaultSheet.getRange(1, 1, 1, 6).setFontWeight('bold').setBackground('#e2e8f0');
      SpreadsheetApp.flush();
    }

    chuanHoaTatCa9TabVanHanh_(ss);

    for (let i = 0; i < legacySheets.length; i++) {
      const targetDel = ss.getSheetByName(legacySheets[i].getName());
      if (targetDel && DANH_SACH_9_TAB_CHUAN.indexOf(targetDel.getName()) === -1) {
        ss.deleteSheet(targetDel);
      }
    }

    for (let idx = 0; idx < DANH_SACH_9_TAB_CHUAN.length; idx++) {
      const sh = ss.getSheetByName(DANH_SACH_9_TAB_CHUAN[idx]);
      if (sh) {
        ss.setActiveSheet(sh);
        ss.moveActiveSheet(idx + 1);
      }
    }
    const firstSheet = ss.getSheetByName(DANH_SACH_9_TAB_CHUAN[0]);
    if (firstSheet) ss.setActiveSheet(firstSheet);

    if (CAU_HINH_DONG_BO_GH.DOI_TEN_FILE_CHINH && ss.getName() !== CAU_HINH_DONG_BO_GH.TEN_FILE_CHINH_CHUAN) {
      ss.rename(CAU_HINH_DONG_BO_GH.TEN_FILE_CHINH_CHUAN);
    }

    xoaToanBoCacheHeThong_();
    const detail = {
      durationMs: Date.now() - startMs,
      backupSpreadsheet: backupName,
      archiveSpreadsheet: archiveName || '(Không có tab cũ cần tách)',
      archiveUrl: archiveUrl,
      archivedTabCount: archivedSummary.length,
      archivedTabs: archivedSummary.map(r => r[1]),
      activeTabs: DANH_SACH_9_TAB_CHUAN
    };
    ghiLogHeThong_(ss, 'MIGRATE_9_TABS_AND_ARCHIVE', 'DatabaseSchema', 'SUCCESS', detail);
    SpreadsheetApp.flush();

    Logger.log('=== HOÀN TẤT CHUẨN HÓA 9 TAB & TÁCH ' + archivedSummary.length + ' TAB CŨ SANG ARCHIVE ===');
    Logger.log(JSON.stringify(detail, null, 2));
    return detail;
  } finally {
    try { SpreadsheetApp.flush(); } catch (_) {}
    lock.releaseLock();
  }
}

function chuanHoaTatCa9TabVanHanh_(ss) {
  const shBaiHoc = damBaoTabVaTieuDe_(ss, CAU_HINH_DONG_BO_GH.SHEET_BAI_HOC, COT_CHUAN_01_BAI_HOC, '#dbeafe');
  boSungDu75BaiMucLuc_(shBaiHoc);
  damBaoTabVaTieuDe_(ss, CAU_HINH_DONG_BO_GH.SHEET_CAP_DO, COT_CHUAN_02_CAP_DO, '#e0e7ff');
  damBaoTabVaTieuDe_(ss, CAU_HINH_DONG_BO_GH.SHEET_NHOM_BAI, COT_CHUAN_03_NHOM_BAI, '#ede9fe');
  damBaoTabVaTieuDe_(ss, CAU_HINH_DONG_BO_GH.SHEET_CAU_HOI, COT_CHUAN_04_CAU_HOI_30, '#dcfce7');

  const shCauHinh = damBaoTabVaTieuDe_(ss, CAU_HINH_DONG_BO_GH.SHEET_CAU_HINH, COT_CHUAN_05_CAU_HINH, '#fef3c7');
  if (shCauHinh.getLastRow() < 2) {
    const defaults = [
      ['reward_each', 2, 'Số sao thưởng cho mỗi câu trả lời đúng'],
      ['reward_level', 10, 'Số sao thưởng khi hoàn thành cấp độ'],
      ['pass_rule', '100%', 'Ngưỡng đạt chuẩn hoàn thành bài học']
    ];
    shCauHinh.getRange(2, 1, defaults.length, 3).setValues(defaults);
  }

  damBaoTabVaTieuDe_(ss, CAU_HINH_DONG_BO_GH.SHEET_LAN_LAM_BAI, COT_CHUAN_90_LAN_LAM_BAI, '#f1f5f9');
  damBaoTabVaTieuDe_(ss, CAU_HINH_DONG_BO_GH.SHEET_SO_SAO, COT_CHUAN_91_SO_SAO, '#f1f5f9');
  damBaoTabVaTieuDe_(ss, CAU_HINH_DONG_BO_GH.SHEET_GHI_CHU_PH, COT_CHUAN_92_GHI_CHU_PH, '#f1f5f9');
  damBaoTabVaTieuDe_(ss, CAU_HINH_DONG_BO_GH.SHEET_LOG_HE_THONG, COT_CHUAN_LOG_HE_THONG, '#fee2e2');
}

function damBaoTabVaTieuDe_(ss, sheetName, requiredHeaders, headerBgHex) {
  let sh = ss.getSheetByName(sheetName);
  if (!sh) sh = ss.insertSheet(sheetName);

  const lastCol = sh.getLastColumn();
  if (lastCol < 1) {
    sh.getRange(1, 1, 1, requiredHeaders.length).setValues([requiredHeaders]);
  } else {
    const existingHeaders = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(h => String(h || '').trim());
    const missing = requiredHeaders.filter(col => existingHeaders.indexOf(col) === -1);
    if (missing.length > 0) {
      sh.getRange(1, lastCol + 1, 1, missing.length).setValues([missing]);
    }
  }

  const finalCols = Math.max(sh.getLastColumn(), requiredHeaders.length);
  const headerRange = sh.getRange(1, 1, 1, finalCols);
  headerRange.setFontWeight('bold');
  if (headerBgHex) headerRange.setBackground(headerBgHex);
  sh.setFrozenRows(1);
  return sh;
}

function boSungDu75BaiMucLuc_(sheetBaiHoc) {
  const lastCol = sheetBaiHoc.getLastColumn();
  const headers = sheetBaiHoc.getRange(1, 1, 1, lastCol).getValues()[0].map(h => String(h || '').trim());
  const colId = headers.indexOf('lesson_id');
  if (colId === -1) return;

  const existingIds = {};
  const lastRow = sheetBaiHoc.getLastRow();
  if (lastRow > 1) {
    const idRange = sheetBaiHoc.getRange(2, colId + 1, lastRow - 1, 1);
    const vals = idRange.getValues();
    let normalizedAny = false;
    for (let i = 0; i < vals.length; i++) {
      let id = String(vals[i][0] || '').trim();
      const mShort = id.match(/^toan_b([1-9])$/);
      if (mShort) {
        id = 'toan_b0' + mShort[1];
        vals[i][0] = id;
        normalizedAny = true;
      }
      if (id) existingIds[id] = true;
    }
    if (normalizedAny) idRange.setValues(vals);
  }

  const rowsToAppend = [];
  for (let n = 1; n <= CAU_HINH_DONG_BO_GH.TONG_SO_BAI_CHUONG_TRINH; n++) {
    const lid = 'toan_b' + (n < 10 ? '0' + n : String(n));
    if (existingIds[lid]) continue;
    const obj = {
      lesson_id: lid,
      subject: 'toan',
      grade: 2,
      volume: n <= 36 ? 1 : 2,
      lesson_number: n,
      title: 'Bài ' + n + '. (Chờ cập nhật tên bài)',
      levels: '',
      version: '',
      question_count: 0,
      synced_at: '',
      qa_status: 'Chưa biên soạn',
      status: 'Chưa biên soạn'
    };
    rowsToAppend.push(headers.map(h => (obj[h] !== undefined ? obj[h] : '')));
  }

  if (rowsToAppend.length > 0) {
    sheetBaiHoc.getRange(sheetBaiHoc.getLastRow() + 1, 1, rowsToAppend.length, lastCol).setValues(rowsToAppend);
  }
}

function ghiLogHeThong_(ss, action, moduleName, status, detailObj) {
  try {
    const shLog = damBaoTabVaTieuDe_(ss, CAU_HINH_DONG_BO_GH.SHEET_LOG_HE_THONG, COT_CHUAN_LOG_HE_THONG, '#fee2e2');
    const now = new Date();
    const vnTime = Utilities.formatDate(now, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd HH:mm:ss');
    let email = '';
    try { email = Session.getActiveUser().getEmail() || ''; } catch (_) {}
    const row = [[
      vnTime,
      now.toISOString(),
      email || 'system_admin',
      String(action || ''),
      String(moduleName || ''),
      String(status || 'INFO'),
      JSON.stringify(detailObj || {})
    ]];
    shLog.getRange(shLog.getLastRow() + 1, 1, 1, COT_CHUAN_LOG_HE_THONG.length).setValues(row);
  } catch (e) {
    Logger.log('Không thể ghi Log_HeThong: ' + (e && e.message ? e.message : e));
  }
}

function diChuyenFileVaoThuMucCha_(sourceSpreadsheetId, newFileId) {
  try {
    const srcFile = DriveApp.getFileById(sourceSpreadsheetId);
    const parents = srcFile.getParents();
    if (parents.hasNext()) {
      DriveApp.getFileById(newFileId).moveTo(parents.next());
    }
  } catch (e) {
    Logger.log('Lưu ý di chuyển file vào thư mục cha: ' + e.message);
  }
}

function xoaToanBoCacheHeThong_() {
  try {
    const cache = CacheService.getScriptCache();
    const keys = ['kho_lo_trinh_v1'];
    for (let n = 1; n <= CAU_HINH_DONG_BO_GH.TONG_SO_BAI_CHUONG_TRINH; n++) {
      const lid = 'toan_b' + n;
      keys.push('BAI_HOC_' + lid);
      keys.push('kho_bai_g6_v3_visual_display_only_' + lid);
      if (typeof KHO_BAI_HOC_VERSION !== 'undefined' && KHO_BAI_HOC_VERSION) {
        keys.push('kho_bai_' + KHO_BAI_HOC_VERSION + '_' + lid);
      }
    }
    for (let i = 0; i < keys.length; i += 100) {
      cache.removeAll(keys.slice(i, i + 100));
    }
  } catch (e) {
    Logger.log('Lưu ý khi xóa toàn bộ ScriptCache: ' + e.message);
  }
}

/**
 * 4. ÉP ĐỒNG BỘ LẠI TOÀN BỘ BÀI HỌC (CHẠY 1 LẦN SAU KHI DỌN CỘT HOẶC CẬP NHẬT HÀNG LOẠT)
 */
function epDongBoTatCaBaiHocTuGitHub() {
  return dongBoBaiHocTuGitHub(true);
}

/**
 * 5. ĐỒNG BỘ IN-MEMORY BATCH MERGE (1 LẦN ĐỌC + 1 LẦN GHI MỖI TAB CHO TỐI ĐA 75 BÀI)
 */
function dongBoBaiHocTuGitHub(epGhiLaiTatCa) {
  const startMs = Date.now();
  const forceAll = epGhiLaiTatCa === true || CAU_HINH_DONG_BO_GH.EP_GHI_LAI_TAT_CA === true;
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(30000);
  } catch (lockErr) {
    throw new Error('Hệ thống đang đồng bộ ở phiên khác (quá 30 giây chờ khóa): ' + (lockErr && lockErr.message ? lockErr.message : lockErr));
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
    const allProps = props.getProperties();
    const danhSach = manifest.lessons.slice(0, CAU_HINH_DONG_BO_GH.MAX_BAI_MOI_LAN_RUN);

    const canCapNhat = [];
    let boQuaTrungPhienBan = 0;
    let loiBai = 0;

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
      const versionCu = allProps[propKey] || '';
      if (!forceAll && versionMoi && versionCu === versionMoi) {
        boQuaTrungPhienBan++;
        continue;
      }

      try {
        const questions = taiJsonTuGitHub_(urlBai, versionMoi);
        if (!Array.isArray(questions)) {
          throw new Error('Dữ liệu bài học không phải mảng câu hỏi.');
        }
        canCapNhat.push({ lessonId: lessonId, versionMoi: versionMoi, item: item, questions: questions });
      } catch (err) {
        loiBai++;
        Logger.log('Lỗi tải [' + lessonId + ']: ' + (err && err.message ? err.message : err));
      }
    }

    const danhSachDaCapNhat = [];
    if (canCapNhat.length > 0) {
      const updatedMap = {};
      const updatedIds = {};
      for (let i = 0; i < canCapNhat.length; i++) {
        updatedMap[canCapNhat[i].lessonId] = canCapNhat[i];
        updatedIds[canCapNhat[i].lessonId] = true;
      }

      ghiBatchCauHoi_(sheetCauHoi, canCapNhat, updatedIds);
      ghiBatchCapDoVaNhomBai_(sheetCapDo, sheetNhomBai, canCapNhat, updatedIds);
      ghiBatchTrangThaiBaiHoc_(sheetBaiHoc, updatedMap);

      SpreadsheetApp.flush();

      const newProps = {};
      for (let i = 0; i < canCapNhat.length; i++) {
        const u = canCapNhat[i];
        if (u.versionMoi) newProps['GH_VER_' + u.lessonId] = u.versionMoi;
        xoaCacheBaiHocAnToan_(u.lessonId);
        danhSachDaCapNhat.push(u.lessonId + '@' + u.versionMoi);
        Logger.log('Đã đồng bộ [' + u.lessonId + '] (' + u.questions.length + ' câu, v=' + u.versionMoi + ')');
      }
      if (Object.keys(newProps).length > 0) {
        props.setProperties(newProps);
      }
    }

    const tongKet = 'Hoàn tất sau ' + (Date.now() - startMs) + 'ms | Cập nhật: ' + danhSachDaCapNhat.length +
      ' | Bỏ qua (trùng version): ' + boQuaTrungPhienBan +
      ' | Lỗi: ' + loiBai;

    if (danhSachDaCapNhat.length > 0 || loiBai > 0) {
      ghiLogHeThong_(ss, forceAll ? 'FORCE_SYNC_BATCH' : 'SYNC_GITHUB_BATCH', 'DongBoGitHub', loiBai > 0 ? 'PARTIAL_ERROR' : 'SUCCESS', {
        durationMs: Date.now() - startMs,
        updated: danhSachDaCapNhat,
        skipped: boQuaTrungPhienBan,
        errors: loiBai
      });
    }

    Logger.log('=== ' + tongKet + ' ===');
    return tongKet;
  } finally {
    try { SpreadsheetApp.flush(); } catch (_) {}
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

function ghiBatchCauHoi_(sheet, updates, updatedIds) {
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
  const keptRows = [];
  if (lastRow > 1) {
    let oldData = sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();
    for (let r = 0; r < oldData.length; r++) {
      const lid = String(oldData[r][colLessonId] || '').trim();
      if (!updatedIds[lid]) keptRows.push(oldData[r]);
    }
    oldData = null;
  }

  const addedRows = [];
  for (let u = 0; u < updates.length; u++) {
    const lessonId = updates[u].lessonId;
    const questions = updates[u].questions;
    for (let idx = 0; idx < questions.length; idx++) {
      const q = questions[idx];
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
      addedRows.push(row);
    }
  }

  let finalRows = keptRows.concat(addedRows);
  if (lastRow > 1) sheet.getRange(2, 1, lastRow - 1, lastCol).clearContent();
  if (finalRows.length > 0) sheet.getRange(2, 1, finalRows.length, lastCol).setValues(finalRows);
  finalRows = null;
}

function ghiBatchCapDoVaNhomBai_(sheetCapDo, sheetNhomBai, updates, updatedIds) {
  const lvMeta = {
    LV1: { name: 'Học kiến thức', source_role: 'Sách giáo khoa' },
    LV2: { name: 'Luyện tập', source_role: 'Sách bài tập' },
    LV3: { name: 'Vận dụng nâng cao', source_role: 'Sách tham khảo' }
  };
  const lvOrder = ['LV1', 'LV2', 'LV3'];

  const perLessonStats = updates.map(u => {
    const lvCounts = { LV1: 0, LV2: 0, LV3: 0 };
    const secMap = {};
    const questions = u.questions;
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      const lv = String(q.level || 'LV1').trim().toUpperCase();
      const normLv = lvMeta[lv] ? lv : 'LV1';
      lvCounts[normLv] = (lvCounts[normLv] || 0) + 1;

      const levelId = u.lessonId + '_' + normLv.toLowerCase();
      const secId = String(q.section_id || (levelId + '_sec1')).trim();
      if (!secMap[secId]) {
        secMap[secId] = {
          section_id: secId,
          lesson_id: u.lessonId,
          level_id: levelId,
          level: normLv,
          name: String(q.section_title || q.group || '').trim(),
          question_type: String(q.type || 'fill_in').trim(),
          question_count: 0
        };
      }
      secMap[secId].question_count++;
    }
    return { lessonId: u.lessonId, lvCounts: lvCounts, secMap: secMap };
  });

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
          const lid = String(old[r][colLesson] || '').trim();
          if (!updatedIds[lid]) keep.push(old[r]);
        }
        old = null;
      }

      const addLevels = [];
      for (let i = 0; i < perLessonStats.length; i++) {
        const st = perLessonStats[i];
        for (let k = 0; k < lvOrder.length; k++) {
          const lv = lvOrder[k];
          if (!st.lvCounts[lv]) continue;
          const levelId = st.lessonId + '_' + lv.toLowerCase();
          const secCount = Object.keys(st.secMap).filter(s => st.secMap[s].level_id === levelId).length;
          const obj = {
            level_id: levelId,
            lesson_id: st.lessonId,
            level: lv,
            name: lvMeta[lv].name,
            source_role: lvMeta[lv].source_role,
            section_count: secCount,
            question_count: st.lvCounts[lv]
          };
          addLevels.push(headers.map(h => (obj[h] !== undefined ? obj[h] : '')));
        }
      }

      let allLv = keep.concat(addLevels);
      if (lastRow > 1) sheetCapDo.getRange(2, 1, lastRow - 1, lastCol).clearContent();
      if (allLv.length > 0) sheetCapDo.getRange(2, 1, allLv.length, lastCol).setValues(allLv);
      allLv = null;
    }
  }

  if (sheetNhomBai && sheetNhomBai.getLastColumn() > 0) {
    const lastCol = sheetNhomBai.getLastColumn();
    const headers = sheetNhomBai.getRange(1, 1, 1, lastCol).getValues()[0].map(h => String(h || '').trim());
    const colLevelId = headers.indexOf('level_id');
    const colLessonId = headers.indexOf('lesson_id');
    const colSecId = headers.indexOf('section_id');
    const colName = headers.indexOf('name');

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
        const inferredLesson = rLesson || (rLevel.match(/^(toan_b\d{1,3})_/) ? rLevel.match(/^(toan_b\d{1,3})_/)[1] : '');
        if (!updatedIds[inferredLesson]) {
          keep.push(old[r]);
        } else if (rSec && rName && !/^toan_b\d+/i.test(rName)) {
          oldNames[rSec] = rName;
        }
      }
      old = null;
    }

    const addSecs = [];
    for (let i = 0; i < perLessonStats.length; i++) {
      const secMap = perLessonStats[i].secMap;
      Object.keys(secMap).forEach((secId, idx) => {
        const finalName = secMap[secId].name || oldNames[secId] || ('Bài ' + (idx + 1));
        const item = Object.assign({ order: idx + 1 }, secMap[secId], { name: finalName });
        addSecs.push(headers.map(h => (item[h] !== undefined ? item[h] : '')));
      });
    }

    let allSec = keep.concat(addSecs);
    if (lastRow > 1) sheetNhomBai.getRange(2, 1, lastRow - 1, lastCol).clearContent();
    if (allSec.length > 0) sheetNhomBai.getRange(2, 1, allSec.length, lastCol).setValues(allSec);
    allSec = null;
  }
}

function ghiBatchTrangThaiBaiHoc_(sheetBaiHoc, updatedMap) {
  if (!sheetBaiHoc || sheetBaiHoc.getLastRow() < 2) return;
  const lvOrder = ['LV1', 'LV2', 'LV3'];

  let lastCol = sheetBaiHoc.getLastColumn();
  let headers = sheetBaiHoc.getRange(1, 1, 1, lastCol).getValues()[0].map(h => String(h || '').trim());
  const colId = headers.indexOf('lesson_id');
  if (colId === -1) return;

  if (headers.indexOf('visual_renderer_policy_json') === -1) {
    sheetBaiHoc.getRange(1, lastCol + 1, 1, 1).setValues([['visual_renderer_policy_json']]);
    headers = headers.concat(['visual_renderer_policy_json']);
    lastCol = headers.length;
  }

  const colTitle = headers.indexOf('title');
  const colLevels = headers.indexOf('levels');
  const colVersion = headers.indexOf('version');
  const colCount = headers.indexOf('question_count');
  const colSynced = headers.indexOf('synced_at');
  const colQaStatus = headers.indexOf('qa_status');
  const colStatus = headers.indexOf('status');
  const colPolicy = headers.indexOf('visual_renderer_policy_json');

  const lastRow = sheetBaiHoc.getLastRow();
  let data = sheetBaiHoc.getRange(2, 1, lastRow - 1, lastCol).getValues();
  const b20Row = data.find(r => String(r[colId] || '').trim() === 'toan_b20');

  const activeQaStatusSample = (colQaStatus !== -1 && b20Row && String(b20Row[colQaStatus] || '').trim())
    ? String(b20Row[colQaStatus]).trim()
    : 'Chưa đối chiếu SGK';
  const activeStatusSample = (colStatus !== -1 && b20Row && String(b20Row[colStatus] || '').trim())
    ? String(b20Row[colStatus]).trim()
    : '';

  let changedAny = false;
  const now = new Date();

  for (let i = 0; i < data.length; i++) {
    let lid = String(data[i][colId] || '').trim();
    const mShort = lid.match(/^toan_b([1-9])$/);
    if (mShort) {
      lid = 'toan_b0' + mShort[1];
      data[i][colId] = lid;
      changedAny = true;
    }
    const u = updatedMap[lid];
    if (!u) continue;
    if (colTitle !== -1 && u.item && u.item.title) {
      const curTitle = String(data[i][colTitle] || '').trim();
      if (!curTitle || /chờ cập nhật/i.test(curTitle)) {
        data[i][colTitle] = String(u.item.title).trim();
      }
    }

    const lvPresent = {};
    for (let k = 0; k < u.questions.length; k++) {
      const lv = String((u.questions[k] && u.questions[k].level) || '').trim().toUpperCase();
      if (lvOrder.indexOf(lv) !== -1) lvPresent[lv] = true;
    }
    const levelsStr = lvOrder.filter(lv => lvPresent[lv]).join('/');

    if (colLevels !== -1 && levelsStr) data[i][colLevels] = levelsStr;
    if (colVersion !== -1) data[i][colVersion] = u.versionMoi;
    if (colCount !== -1) data[i][colCount] = u.questions.length;
    if (colSynced !== -1) data[i][colSynced] = now;
    if (colPolicy !== -1 && u.item && u.item.visual_renderer_policy_json) {
      data[i][colPolicy] = typeof u.item.visual_renderer_policy_json === 'string'
        ? u.item.visual_renderer_policy_json
        : JSON.stringify(u.item.visual_renderer_policy_json);
    }
    if (colQaStatus !== -1) {
      const curQa = String(data[i][colQaStatus] || '').trim();
      if (!curQa || curQa === 'Chưa biên soạn') data[i][colQaStatus] = activeQaStatusSample;
    }
    if (colStatus !== -1 && activeStatusSample) {
      const curSt = String(data[i][colStatus] || '').trim();
      if (!curSt || curSt === 'Chưa biên soạn') data[i][colStatus] = activeStatusSample;
    }
    changedAny = true;
  }

  if (changedAny) {
    sheetBaiHoc.getRange(2, 1, data.length, lastCol).setValues(data);
  }
  data = null;
}

function xoaCacheBaiHocAnToan_(lessonId) {
  try {
    if (typeof khoLamMoiBai_ === 'function') khoLamMoiBai_(lessonId);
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
