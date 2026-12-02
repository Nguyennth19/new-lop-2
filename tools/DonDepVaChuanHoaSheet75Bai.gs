/* File: DongBoGitHub.gs */
/**
 * Đồng bộ toàn bộ danh sách bài học từ manifest.json trên GitHub (nhánh data-lessons) về Google Sheets,
 * đồng thời cung cấp bộ công cụ dọn tách các tab staging/backup cũ sang file Archive và chuẩn hóa
 * kiến trúc 9 tab vận hành sạch cho 75 bài Toán 2.
 *
 * Chuẩn Enterprise GAS: LockService.waitLock(30000), 100% Batch 2D Array (getValues/setValues),
 * phá cache CDN (?v=), đối soát 1:1 trước khi xóa tab cũ và ghi Audit Log vào Log_HeThong.
 */
const CAU_HINH_DONG_BO_GH = {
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
  MAX_BAI_MOI_LAN_RUN: 50,
  EP_GHI_LAI_TAT_CA: false
};

const DANH_SACH_9_TAB_CHUAN = [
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

const COT_CHUAN_01_BAI_HOC = [
  'lesson_id', 'subject', 'grade', 'volume', 'lesson_no', 'title',
  'levels', 'version', 'question_count', 'synced_at', 'qa_status', 'status',
  'source_note', 'curriculum_topic', 'week_no', 'book_pages', 'owner_note',
  'visual_renderer_policy_json'
];

const COT_CHUAN_02_CAP_DO = [
  'level_id', 'lesson_id', 'level', 'name', 'source_role',
  'section_count', 'question_count', 'plan_version', 'pedagogy_goal',
  'target_accuracy', 'time_budget_sec', 'reward_stars', 'unlock_rule',
  'hint_policy', 'retry_policy', 'review_status', 'updated_at',
  'reviewer', 'implementation_notes'
];

const COT_CHUAN_03_NHOM_BAI = [
  'section_id', 'lesson_id', 'level_id', 'level', 'order',
  'name', 'question_type', 'question_count'
];

const COT_CHUAN_04_CAU_HOI_30 = [
  'question_id', 'lesson_id', 'level', 'section_id', 'order', 'label', 'type',
  'prompt', 'n1', 'op', 'n2', 'answer', 'unit', 'group', 'theme', 'summary',
  'solution_prompt', 'tts', 'svg', 'puzzle_json', 'metadata_json', 'asset_id',
  'visual_intent', 'section_title', 'renderer_id', 'skill_id', 'semantic_label',
  'count_unit', 'exact_quantity', 'public_variant_json'
];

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

const COT_CHUAN_05_CAU_HINH = ['key', 'value', 'description', 'updated_at'];
const COT_CHUAN_90_LAN_LAM_BAI = [
  'attempt_id', 'at_utc', 'profile_id', 'lesson_id', 'level',
  'correct', 'total', 'answered', 'active_seconds', 'subject', 'title', 'correct_ids'
];
const COT_CHUAN_91_SO_SAO = ['star_id', 'at_utc', 'profile_id', 'lesson_id', 'level', 'attempt_id', 'reason', 'stars', 'note'];
const COT_CHUAN_92_GHI_CHU_PH = ['note_id', 'at_utc', 'profile_id', 'author', 'lesson_id', 'content', 'status'];
const COT_CHUAN_LOG_HE_THONG = ['timestamp_vn', 'timestamp_utc', 'user_email', 'action', 'module', 'status', 'detail_json'];

/**
 * 1. CHẠY THỬ (DRY-RUN): Kiểm kê các tab hiện có, liệt kê danh sách tab staging cũ sẽ tách sang Archive
 * và kiểm tra tình trạng 9 tab vận hành chuẩn mà KHÔNG thay đổi dữ liệu.
 */
function xemTruocDonDepSheet75Bai() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const allSheets = ss.getSheets();
  const giuLai = [];
  const tachArchive = [];

  for (let i = 0; i < allSheets.length; i++) {
    const sh = allSheets[i];
    const name = sh.getName();
    const info = {
      name: name,
      rows: sh.getLastRow(),
      cols: sh.getLastColumn()
    };
    if (DANH_SACH_9_TAB_CHUAN.indexOf(name) !== -1) {
      giuLai.push(info);
    } else {
      tachArchive.push(info);
    }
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
 * 2. THỰC THI CHÍNH:
 * - Tạo bản sao lưu toàn bộ file gốc (BACKUP_TRUOC_CHUAN_HOA_...)
 * - Tách toàn bộ tab staging/backup cũ sang file ARCHIVE_STAGING_TOAN2_... và đối soát khớp 100% số dòng/cột
 * - Xóa an toàn các tab cũ trên file vận hành sau khi đối soát xong
 * - Chuẩn hóa cấu trúc, tiêu đề cột và thứ tự đúng 9 tab vận hành sạch cho 75 bài Toán 2
 * - Xóa sạch CacheService và ghi Audit Log vào tab Log_HeThong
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

    // Bước A: Tạo bản sao lưu toàn bộ file trước khi biến đổi cấu trúc
    const backupName = 'BACKUP_TRUOC_CHUAN_HOA_' + stamp;
    const backupCopy = ss.copy(backupName);
    diChuyenFileVaoThuMucCha_(ss.getId(), backupCopy.getId());

    // Bước B: Tạo file Archive và sao chép + đối soát 1:1 toàn bộ tab staging/backup cũ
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
          throw new Error(
            'DỪNG KHẨN CẤP (ABORT): Đối soát tab "' + origName + '" sang Archive không khớp (' +
            srcRows + 'x' + srcCols + ' vs ' + dstRows + 'x' + dstCols + '). Chưa xóa bất kỳ tab nào!'
          );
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

    // Bước C: Chuẩn hóa đủ 9 tab vận hành trước khi xóa tab cũ (đảm bảo luôn còn >= 9 tab)
    chuanHoaTatCa9TabVanHanh_(ss);

    // Bước D: Xóa an toàn các tab staging/backup cũ đã được đối soát 100% trong Archive
    for (let i = 0; i < legacySheets.length; i++) {
      const targetDel = ss.getSheetByName(legacySheets[i].getName());
      if (targetDel && DANH_SACH_9_TAB_CHUAN.indexOf(targetDel.getName()) === -1) {
        ss.deleteSheet(targetDel);
      }
    }

    // Bước E: Sắp xếp lại đúng thứ tự 9 tab vận hành chuẩn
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

    // Bước F: Xóa toàn bộ cache cũ & ghi Audit Log vào Log_HeThong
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
    try {
      SpreadsheetApp.flush();
    } catch (_) {}
    lock.releaseLock();
  }
}

function chuanHoaTatCa9TabVanHanh_(ss) {
  // 1. 01_Bai_hoc (Đảm bảo đủ 18 cột chuẩn và đủ 75 dòng mục lục toan_b1 -> toan_b75)
  const shBaiHoc = damBaoTabVaTieuDe_(ss, CAU_HINH_DONG_BO_GH.SHEET_BAI_HOC, COT_CHUAN_01_BAI_HOC, '#dbeafe');
  boSungDu75BaiMucLuc_(shBaiHoc);

  // 2. 02_Cap_do (19 cột chuẩn)
  damBaoTabVaTieuDe_(ss, CAU_HINH_DONG_BO_GH.SHEET_CAP_DO, COT_CHUAN_02_CAP_DO, '#e0e7ff');

  // 3. 03_Nhom_bai (8 cột chuẩn)
  damBaoTabVaTieuDe_(ss, CAU_HINH_DONG_BO_GH.SHEET_NHOM_BAI, COT_CHUAN_03_NHOM_BAI, '#ede9fe');

  // 4. 04_Cau_hoi (Khóa cứng đúng 30 cột A:AD)
  damBaoTabVaTieuDe_(ss, CAU_HINH_DONG_BO_GH.SHEET_CAU_HOI, COT_CHUAN_04_CAU_HOI_30, '#dcfce7');

  // 5. 05_Cau_hinh
  const shCauHinh = damBaoTabVaTieuDe_(ss, CAU_HINH_DONG_BO_GH.SHEET_CAU_HINH, COT_CHUAN_05_CAU_HINH, '#fef3c7');
  if (shCauHinh.getLastRow() < 2) {
    const nowIso = new Date().toISOString();
    const defaults = [
      ['reward_each', 2, 'Số sao thưởng cho mỗi câu trả lời đúng', nowIso],
      ['reward_level', 10, 'Số sao thưởng khi hoàn thành cấp độ', nowIso],
      ['pass_rule', '100%', 'Ngưỡng đạt chuẩn hoàn thành bài học', nowIso],
      ['curriculum_total_lessons', 75, 'Tổng số bài học chương trình Toán lớp 2', nowIso]
    ];
    shCauHinh.getRange(2, 1, defaults.length, 4).setValues(defaults);
  }

  // 6. 90_Lan_lam_bai
  damBaoTabVaTieuDe_(ss, CAU_HINH_DONG_BO_GH.SHEET_LAN_LAM_BAI, COT_CHUAN_90_LAN_LAM_BAI, '#f1f5f9');

  // 7. 91_So_sao
  damBaoTabVaTieuDe_(ss, CAU_HINH_DONG_BO_GH.SHEET_SO_SAO, COT_CHUAN_91_SO_SAO, '#f1f5f9');

  // 8. 92_Ghi_chu_phu_huynh
  damBaoTabVaTieuDe_(ss, CAU_HINH_DONG_BO_GH.SHEET_GHI_CHU_PH, COT_CHUAN_92_GHI_CHU_PH, '#f1f5f9');

  // 9. Log_HeThong
  damBaoTabVaTieuDe_(ss, CAU_HINH_DONG_BO_GH.SHEET_LOG_HE_THONG, COT_CHUAN_LOG_HE_THONG, '#fee2e2');
}

function damBaoTabVaTieuDe_(ss, sheetName, requiredHeaders, headerBgHex) {
  let sh = ss.getSheetByName(sheetName);
  if (!sh) {
    sh = ss.insertSheet(sheetName);
  }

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
    const vals = sheetBaiHoc.getRange(2, colId + 1, lastRow - 1, 1).getValues();
    for (let i = 0; i < vals.length; i++) {
      const id = String(vals[i][0] || '').trim();
      if (id) existingIds[id] = true;
    }
  }

  const rowsToAppend = [];
  for (let n = 1; n <= CAU_HINH_DONG_BO_GH.TONG_SO_BAI_CHUONG_TRINH; n++) {
    const lid = 'toan_b' + n;
    if (existingIds[lid]) continue;
    const obj = {
      lesson_id: lid,
      subject: 'toan',
      grade: 2,
      volume: n <= 36 ? 1 : 2,
      lesson_no: n,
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
    try {
      email = Session.getActiveUser().getEmail() || '';
    } catch (_) {}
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
      const folder = parents.next();
      const targetFile = DriveApp.getFileById(newFileId);
      targetFile.moveTo(folder);
    }
  } catch (e) {
    Logger.log('Lưu ý di chuyển file vào thư mục cha (bỏ qua nếu chỉ cấp quyền CurrentOnly): ' + e.message);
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
 * 3. ĐỒNG BỘ DỮ LIỆU BÀI HỌC TỪ GITHUB (data-lessons -> 9 tab chuẩn + Log_HeThong)
 */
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
    const danhSachDaCapNhat = [];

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
        danhSachDaCapNhat.push(lessonId + '@' + versionMoi);
        Logger.log('Đã đồng bộ [' + lessonId + '] (' + questions.length + ' câu, v=' + versionMoi + ')');
      } catch (err) {
        loiBai++;
        Logger.log('Lỗi đồng bộ [' + lessonId + ']: ' + (err && err.message ? err.message : err));
      }
    }

    const tongKet = 'Hoàn tất sau ' + (Date.now() - startMs) + 'ms | Cập nhật: ' + daCapNhat +
      ' | Bỏ qua (trùng version): ' + boQuaTrungPhienBan +
      ' | Lỗi: ' + loiBai;

    if (daCapNhat > 0 || loiBai > 0) {
      ghiLogHeThong_(ss, 'SYNC_GITHUB_DATA_LESSONS', 'DongBoGitHub', loiBai > 0 ? 'PARTIAL_ERROR' : 'SUCCESS', {
        durationMs: Date.now() - startMs,
        updated: danhSachDaCapNhat,
        skipped: boQuaTrungPhienBan,
        errors: loiBai
      });
    }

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
