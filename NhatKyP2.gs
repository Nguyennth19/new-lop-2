/**
 * NhatKyP2.gs — Sổ Nhật Ký Vận Hành Tầng 2 (Tab 99_Nhat_Ky_P2)
 * Bọc LockService, ghi mảng 2D hàng loạt, chuẩn ISO-8601 (không trả Date object).
 */

const TAB_NHAT_KY_P2_ = '99_Nhat_Ky_P2';
const COT_NHAT_KY_P2_ = [
  'ThoiGian',
  'MaHangMuc',
  'PhienBanCodeSHA',
  'PhienBanDataSHA',
  'SoBaiDongBo',
  'KetQuaHardGate',
  'TrangThaiCache',
  'GhiChuLoi'
];

function ghiNhatKyTrienKhaiP2_(payload) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) {
    throw new Error('Không lấy được LockService để ghi 99_Nhat_Ky_P2.');
  }
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    if (!ss) throw new Error('Không tìm thấy Google Spreadsheet đang gắn với dự án GAS.');

    let sheet = ss.getSheetByName(TAB_NHAT_KY_P2_);
    if (!sheet) {
      sheet = ss.insertSheet(TAB_NHAT_KY_P2_);
      sheet.getRange(1, 1, 1, COT_NHAT_KY_P2_.length).setValues([COT_NHAT_KY_P2_]);
      sheet.setFrozenRows(1);
    } else if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, COT_NHAT_KY_P2_.length).setValues([COT_NHAT_KY_P2_]);
      sheet.setFrozenRows(1);
    }

    const p = payload || {};
    const row = [
      String(p.thoiGian || new Date().toISOString()),
      String(p.maHangMuc || 'MANUAL_SYNC'),
      String(p.phienBanCodeSHA || ''),
      String(p.phienBanDataSHA || ''),
      Number(p.soBaiDongBo || 0),
      String(p.ketQuaHardGate || 'PASS'),
      String(p.trangThaiCache || 'CLEARED'),
      String(p.ghiChuLoi || '')
    ];

    const nextRow = sheet.getLastRow() + 1;
    sheet.getRange(nextRow, 1, 1, row.length).setValues([row]);
    SpreadsheetApp.flush();

    return { ok: true, tab: TAB_NHAT_KY_P2_, row: nextRow, thoiGian: row[0] };
  } finally {
    lock.releaseLock();
  }
}

function testGhiNhatKyP2() {
  return ghiNhatKyTrienKhaiP2_({
    maHangMuc: 'B0.N1.H3',
    phienBanCodeSHA: 'INIT_STEP_0',
    phienBanDataSHA: 'READY',
    soBaiDongBo: 3,
    ketQuaHardGate: 'PASS',
    trangThaiCache: 'READY',
    ghiChuLoi: 'Khởi tạo thành công Tab 99_Nhat_Ky_P2'
  });
}