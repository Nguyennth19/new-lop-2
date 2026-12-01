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