# MASTER PROMPT THI CÔNG LÝ THUYẾT TRỰC QUAN TOÁN 2 (B01 – B75)

Dùng tệp này để giao việc theo từng đợt (Batch) cho Free Claude Code / VS Code trên nhánh mới tách từ `be-hoc`.

## 1. Nguồn chuẩn (Ground Truth)
- Đặc tả 75 bài: `docs/specs/toan_b01_b75_master.json`
- Bảng ảnh kho WebP đã xác minh: `docs/specs/toan_b01_b75_asset_map.json`
- Tệp thi công duy nhất: `21_LyThuyetToan.html`

## 2. Quy tắc bắt buộc (Hard Guardrails)
1. **Không sửa tệp khóa hash:** Tuyệt đối không chạm `19_KhongGianHocToan.html`, `41_HienThiCauHoiToan.html`, `43_CSS_ThanhPhanBaiToan.html`, `GiaoDien.html`, `MayChu.gs`, `26_ChamCauHoiToan.html`.
2. **Giữ nguyên bản demo Bài 20 (`renderLyThuyetBai20_`)** và giữ nguyên cấu trúc `.ml-theory-head` + `<ol>` ở mọi bài để nút **Nghe hướng dẫn (TTS V2)** hoạt động chính xác.
3. **Thứ tự ưu tiên hình ảnh:**
   - Ưu tiên 1: Ảnh WebP có thật từ `docs/specs/toan_b01_b75_asset_map.json` (dùng `cdnUrl` của `cdn.jsdelivr.net`, kèm `onerror` fallback emoji).
   - Ưu tiên 2: Mô hình SVG/HTML tương tác cho học cụ động (tia số, đồng hồ, lịch tháng, hình phẳng, khối 3D, tờ tiền, cân đĩa, khối lập phương, biểu đồ tranh).
   - Không đoán tên tệp ảnh ngoài danh sách đã xác minh.
4. **Kịch bản tương tác 3 nhịp:** Bám sát trường `interactive_action` trong JSON (`Trước khi bấm` → `Khi bấm` → `Sau khi bấm` → cập nhật `#mlTheoryStatus` bằng `Kết luận ngắn`). Không lộ đáp án trước khi bé bấm.
5. **Tối ưu cấu trúc code:** Gom các dạng bài chung mô hình vào hàm dựng dùng lại (data-driven) để tránh lặp code HTML/JS thừa trong `21_LyThuyetToan.html`.

## 3. Lộ trình 4 đợt thi công
- **Đợt 1 (Đồng bộ B01–B24):** Sửa tiêu đề `toan_b17` (bỏ chữ "các"), cập nhật đúng bối cảnh SGK cho `toan_b22` (32 − 7 = 25), `toan_b23` (42 − 15 = 27), `toan_b24` (32 − 9 = 23 bậc thang nhà sóc).
- **Đợt 2 (Tập 1 — B25–B36):** Hình phẳng (B25–B28, B34), Đồng hồ & Lịch tháng (B29–B32), Ôn tập HK1 (B33, B35, B36).
- **Đợt 3 (Tập 2 phần 1 — B37–B58):** Phép nhân/chia bảng 2 & 5 (B37–B45), Khối trụ/khối cầu (B46–B47), Số đến 1 000 (B48–B54), Độ dài & Tiền Việt Nam (B55–B58).
- **Đợt 4 (Tập 2 phần 2 — B59–B75):** Cộng/trừ phạm vi 1 000 (B59–B63), Thống kê – Biểu đồ tranh – Xác suất (B64–B67), Ôn tập cuối năm (B68–B75).

## 4. Cổng kiểm duyệt bắt buộc sau mỗi đợt
```powershell
node tools/kiem-duyet-lo-trinh-dong.cjs
node qa/p1-4/test_p1_4_b_final_source_lock.cjs
node qa/be-hoc-tts-v2/tts-v2.test.cjs
```
Và chạy kiểm thử `vm.Script` + `renderLyThuyetToan()` cho toàn bộ bài trong phạm vi đã mở khóa (0 lỗi cú pháp, không chứa `undefined`, đủ `.ml-theory-head`, `<ol>`, nút tương tác `[data-ml-tv-act]` hoặc `[data-ml-regroup]`).
