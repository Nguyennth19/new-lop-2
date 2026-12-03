/* File: DuLieuToanSheet.gs */
/* G6/P2.1: Adapter môn Toán – chỉ hiển thị bài đã có câu hỏi, sắp xếp chuẩn & ngôn ngữ thân thiện. */
function layBaiToan20() { return khoLayBaiHoc_('toan_b20'); }

function layBaiToanTheoId(lessonId) {
  const id = String(lessonId || 'toan_b20').trim();
  if (!/^toan_b\d{1,3}$/.test(id)) throw Error('Mã bài học không hợp lệ: ' + id);
  return khoLayBaiHoc_(id);
}

/** Chạy thủ công trong Apps Script Editor khi thay câu hỏi. */
function lamMoiBoNhoToan20_() { khoLamMoiBai_('toan_b20'); return 'Đã xóa cache Bài 20'; }
function lamMoiBoNhoToan_(lessonId) {
  const id = String(lessonId || 'toan_b21').trim();
  khoLamMoiBai_(id);
  return 'Đã xóa cache ' + id;
}

var KHO_LO_TRINH_CACHE_KEY = 'kho_lo_trinh_v1';

function xoaCacheLoTrinh_() {
  try {
    CacheService.getScriptCache().remove(KHO_LO_TRINH_CACHE_KEY);
  } catch (e) {}
}

function xacDinhChuDeToan2_(lessonId, row) {
  const explicitTitle = String(row.topic_title || row.chapter_title || row.curriculum_topic || '').trim();
  const explicitId = String(row.topic_id || '').trim();
  if (explicitTitle) {
    const slug = explicitId || ('toan-chu-de-' + explicitTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''));
    return { topicId: slug || 'toan-chu-de-khac', topicTitle: explicitTitle };
  }
  const m = String(lessonId || '').match(/^toan_b(\d{1,3})$/);
  const n = m ? Number(m[1]) : 0;
  if (n >= 1 && n <= 6) return { topicId: 'toan-cd01-on-tap', topicTitle: 'Chủ đề 1: Ôn tập và bổ sung' };
  if (n >= 7 && n <= 14) return { topicId: 'toan-cd02-cong-tru-20', topicTitle: 'Chủ đề 2: Phép cộng, phép trừ trong phạm vi 20' };
  if (n >= 15 && n <= 18) return { topicId: 'toan-cd03-kg-lit', topicTitle: 'Chủ đề 3: Làm quen với khối lượng, dung tích' };
  if (n >= 19 && n <= 24) return { topicId: 'toan-cd04-cong-tru-100', topicTitle: 'Chủ đề 4: Phép cộng, phép trừ (có nhớ) trong phạm vi 100' };
  if (n >= 25 && n <= 30) return { topicId: 'toan-cd05-hinh-phang', topicTitle: 'Chủ đề 5: Làm quen với hình phẳng' };
  if (n >= 31 && n <= 34) return { topicId: 'toan-cd06-ngay-gio', topicTitle: 'Chủ đề 6: Ngày - giờ, giờ - phút, ngày - tháng' };
  if (n >= 35 && n <= 36) return { topicId: 'toan-cd07-on-tap-hk1', topicTitle: 'Chủ đề 7: Ôn tập học kì 1' };
  if (n >= 37 && n <= 45) return { topicId: 'toan-cd08-nhan-chia', topicTitle: 'Chủ đề 8: Phép nhân, phép chia' };
  if (n >= 46 && n <= 47) return { topicId: 'toan-cd09-hinh-khoi', topicTitle: 'Chủ đề 9: Làm quen với hình khối' };
  if (n >= 48 && n <= 55) return { topicId: 'toan-cd10-so-1000', topicTitle: 'Chủ đề 10: Các số trong phạm vi 1000' };
  if (n >= 56 && n <= 60) return { topicId: 'toan-cd11-do-dai-tien', topicTitle: 'Chủ đề 11: Độ dài và đơn vị đo độ dài, tiền Việt Nam' };
  if (n >= 61 && n <= 64) return { topicId: 'toan-cd12-cong-tru-1000', topicTitle: 'Chủ đề 12: Phép cộng, phép trừ trong phạm vi 1000' };
  if (n >= 65 && n <= 67) return { topicId: 'toan-cd13-thong-ke', topicTitle: 'Chủ đề 13: Làm quen với yếu tố thống kê, xác suất' };
  if (n >= 68 && n <= 75) return { topicId: 'toan-cd14-on-tap-cuoi-nam', topicTitle: 'Chủ đề 14: Ôn tập cuối năm' };
  return { topicId: 'toan-chuong-trinh', topicTitle: 'Toán lớp 2' };
}

function soThuTuBaiHoc_(lessonId, row) {
  const explicitNo = Number(row && row.lesson_number);
  if (isFinite(explicitNo) && explicitNo > 0) return explicitNo;
  const m = String(lessonId || '').match(/_b(\d{1,3})$/);
  return m ? Number(m[1]) : 9999;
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
    const items = [];
    const seen = {};

    for (let i = 0; i < baiRows.length; i++) {
      const b = baiRows[i];
      const id = String(b.lesson_id || '').trim();
      if (!id || seen[id]) continue;
      seen[id] = true;

      const qCount = Number(b.question_count || 0) || 0;
      const title = String(b.title || b.lesson_title || id).trim();
      // Chỉ hiển thị trên màn hình học sinh các bài đã biên soạn có câu hỏi thật
      if (qCount <= 0) continue;
      if (/chờ cập nhật/i.test(title)) continue;

      const rawSub = String(b.subject || '').trim().toLowerCase();
      let subject = 'Toán 2';
      if (id.indexOf('tv_') === 0 || rawSub.indexOf('việt') >= 0 || rawSub === 'tv') {
        subject = 'Tiếng Việt 2';
      } else if (id.indexOf('ta_') === 0 || rawSub.indexOf('anh') >= 0 || rawSub === 'ta') {
        subject = 'Tiếng Anh 2';
      }

      const levelsRaw = String(b.levels || '').trim();
      const lvCount = levelsRaw ? levelsRaw.split('/').filter(Boolean).length : 3;
      const stageCount = Math.max(1, lvCount);
      const topicInfo = subject === 'Toán 2'
        ? xacDinhChuDeToan2_(id, b)
        : {
            topicId: String(b.topic_id || 'chu-de-mac-dinh').trim(),
            topicTitle: String(b.topic_title || b.chapter_title || 'Chương trình học').trim()
          };

      items.push({
        id: id,
        orderNo: soThuTuBaiHoc_(id, b),
        subject: subject,
        topicId: topicInfo.topicId,
        topicTitle: topicInfo.topicTitle,
        title: title,
        desc: stageCount + ' chặng luyện tập · ' + qCount + ' câu',
        questionCount: qCount
      });
    }

    items.sort((a, b) => (a.orderNo - b.orderNo) || a.id.localeCompare(b.id));
    for (let i = 0; i < items.length; i++) {
      delete items[i].orderNo;
    }

    const payload = { ok: true, items: items, publishedCount: items.length };
    try {
      cache.put(KHO_LO_TRINH_CACHE_KEY, JSON.stringify(payload), 300);
    } catch (e) {}
    return payload;
  } catch (err) {
    return { ok: false, items: [], publishedCount: 0, message: String(err && err.message ? err.message : err) };
  }
}
