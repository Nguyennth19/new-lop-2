/* G6: adapter môn Toán – dữ liệu chung qua KhoBaiHoc.gs. */
function layBaiToan20(){return khoLayBaiHoc_('toan_b20');}
function layBaiToanTheoId(lessonId){
 const id=String(lessonId||'toan_b20').trim();
 if(!/^toan_b\d{1,3}$/.test(id))throw Error('Mã bài học không hợp lệ: '+id);
 return khoLayBaiHoc_(id);
}
/** Chạy thủ công trong Apps Script Editor khi thay câu hỏi. */
function lamMoiBoNhoToan20_(){khoLamMoiBai_('toan_b20');return 'Đã xóa cache Bài 20';}
function lamMoiBoNhoToan_(lessonId){const id=String(lessonId||'toan_b21').trim();khoLamMoiBai_(id);return 'Đã xóa cache '+id;}

const KHO_LO_TRINH_CACHE_KEY = 'kho_lo_trinh_v1';

function xoaCacheLoTrinh_() {
  try {
    CacheService.getScriptCache().remove(KHO_LO_TRINH_CACHE_KEY);
  } catch (e) {}
}

function layDanhSachLoTrinhTuSheet() {
  try {
    const cache = CacheService.getScriptCache();
    const cached = cache.get(KHO_LO_TRINH_CACHE_KEY);
    if (cached) {
      return JSON.parse(cached);
    }
    const wb = SpreadsheetApp.getActiveSpreadsheet();
    const baiRows = khoDocTab_(wb, '01_Bai_hoc') || [];
    const cauRows = khoDocTab_(wb, '04_Cau_hoi') || [];
    const countMap = {};
    const levelMap = {};
    for (let i = 0; i < cauRows.length; i++) {
      const r = cauRows[i];
      const lid = String(r.lesson_id || '').trim();
      if (!lid) continue;
      countMap[lid] = (countMap[lid] || 0) + 1;
      const lv = String(r.level || '').trim().toUpperCase();
      if (lv) {
        if (!levelMap[lid]) levelMap[lid] = {};
        levelMap[lid][lv] = true;
      }
    }

    const items = [];
    const seen = {};
    for (let i = 0; i < baiRows.length; i++) {
      const b = baiRows[i];
      const id = String(b.lesson_id || '').trim();
      if (!id || seen[id]) continue;
      seen[id] = true;

      const rawSub = String(b.subject || '').trim().toLowerCase();
      let subject = 'Toán 2';
      if (id.indexOf('tv_') === 0 || rawSub.indexOf('việt') >= 0 || rawSub === 'tv') {
        subject = 'Tiếng Việt 2';
      } else if (id.indexOf('ta_') === 0 || rawSub.indexOf('anh') >= 0 || rawSub === 'ta') {
        subject = 'Tiếng Anh 2';
      }

      const qCount = countMap[id] || Number(b.question_count || 0) || 0;
      const lvCount = levelMap[id] ? Object.keys(levelMap[id]).length : 3;
      const title = String(b.title || b.lesson_title || id).trim();
      const topicId = String(b.topic_id || (subject === 'Toán 2' ? 'toan-chuong-phep-cong' : 'chu-de-mac-dinh')).trim();
      const topicTitle = String(b.topic_title || (subject === 'Toán 2' ? 'Phép cộng có nhớ' : 'Chương trình học')).trim();

      items.push({
        id: id,
        subject: subject,
        topicId: topicId,
        topicTitle: topicTitle,
        title: title,
        desc: 'Dữ liệu từ Google Sheets · ' + Math.max(1, lvCount) + ' cấp độ · ' + qCount + ' câu được chọn từ dữ liệu Sheet',
        questionCount: qCount
      });
    }

    const payload = { ok: true, items: items };
    try {
      cache.put(KHO_LO_TRINH_CACHE_KEY, JSON.stringify(payload), 300);
    } catch (e) {}
    return payload;
  } catch (err) {
    return { ok: false, items: [], message: String(err && err.message ? err.message : err) };
  }
}
