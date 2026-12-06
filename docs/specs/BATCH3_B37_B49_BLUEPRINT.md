# BLUEPRINT THI CÔNG LÝ THUYẾT TOÁN 2 — ĐỢT 3 (B37–B49)

## 1. Phạm vi & Nguồn sự thật duy nhất (Single Source of Truth)
- **Tệp được phép sửa DUY NHẤT:** `21_LyThuyetToan.html`.
- **Phạm vi bài học:** 13 bài từ `toan_b37` đến `toan_b49` trong `KHO_LY_THUYET_TOAN_2`.
- **Nguồn nội dung bắt buộc:** Đọc trực tiếp `title`, `core_concept`, `sgk_example`, `interactive_action` từ `docs/specs/toan_b01_b75_master.json`.
- **Nguồn ảnh kho bắt buộc:** Đối chiếu `docs/specs/toan_b01_b75_asset_map.json` và chỉ dùng tệp `.webp` **đã tồn tại trên đĩa** trong thư mục `assets/`.
- **Tuyệt đối giữ nguyên:** 100% nội dung `toan_b01`–`toan_b36`, hàm `renderLyThuyetBai20_`, và toàn bộ tệp khóa hash (`MayChu.gs`, các tệp `P1.4-B`, `manifest.json`, dữ liệu JSON bài tập).

## 2. Bảng 5 màu chuẩn (Design Tokens đồng bộ App)
Toàn bộ CSS mới cho Đợt 3 chỉ sử dụng đúng 5 nhóm màu sau (không tự chế màu rời rạc):
1. **Primary Sky Blue (Chủ đạo / Nút bấm / Nhấn chính):** `#0284c7`, `#38bdf8`, nền nhạt `#e0f2fe`
2. **Surface & Text (Nền thẻ / Chữ / Viền):** nền `#ffffff` / `#f8fafc`, viền `#cbd5e1` / `#e2e8f0`, chữ `#0f172a` / `#475569`
3. **Success Mint (Kết quả đúng / Đã gộp / Đã chia đều):** `#16a34a`, nền `#f0fdf4`, viền `#86efac`
4. **Warning Amber (Nhóm đang xét / Lưu ý / Điểm nhấn):** `#d97706`, nền `#fffbeb`, viền `#fcd34d`
5. **Accent Purple (Vai trò toán học: Thừa số, Tích, Số chia, Thương, Khối 3D):** `#7c3aed`, nền `#f5f3ff`, viền `#c4b5fd`

## 3. Thứ tự ưu tiên hình ảnh (1 -> 2 -> 3)
1. **Hạng 1 — Ảnh kho WebP (`TV_REPO_ASSETS` qua `cdn.jsdelivr.net`):** Bắt buộc dùng cho toàn bộ đồ vật, nhân vật, trái cây, con vật, phương tiện trong các bài phép nhân/chia và ứng dụng thực tế. **Cấm tuyệt đối** `raw.githubusercontent.com`. Kiểm tra tồn tại trên đĩa trước khi thêm vào `TV_REPO_ASSETS`.
2. **Hạng 2 — SVG dùng chung (chuẩn toán học):** Dùng cho hình khối 3D (khối trụ, khối cầu), khối lập phương 100–10–1, tia số, sơ đồ nối.
3. **Hạng 3 — HTML/CSS:** Chỉ dùng cho bảng nhân/chia, thẻ số, khung nhóm, bảng Hàng Trăm–Chục–Đơn vị và nút tương tác.

## 4. Các hàm dựng dùng chung bắt buộc thêm trong `21_LyThuyetToan.html`
1. `tvMulDivGroupHtml_(cfg)`
   - Dùng cho nhóm bài Phép nhân, Thừa số–Tích, Bảng nhân 2 & 5, Phép chia, Số bị chia–Số chia–Thương, Bảng chia 2 & 5 (`B37–B45`).
   - Hỗ trợ `mode: 'mul' | 'div'`, `groups` (số nhóm), `perGroup` (số phần tử mỗi nhóm), `assetKey` (khóa trong `TV_REPO_ASSETS`) hoặc nhãn gọn, `highlightCount` (số nhóm đang sáng).
   - Trạng thái ban đầu không lộ đáp án tổng/thương; khi bấm nút `[data-ml-tv-act]` mới sáng từng nhóm hoặc hiện phép tính tương ứng và ghi kết luận ngắn vào `#mlTheoryStatus`.
2. `tvSolid3dSvg_(kind, opts)`
   - Dùng cho bài Khối trụ, Khối cầu và Luyện tập chung hình khối (`B46–B47`).
   - `kind: 'cylinder'` (vẽ 2 đáy elip đồng trục, đường khuất nét đứt phía sau, hai cạnh bên thẳng đứng) và `kind: 'sphere'` (hình tròn, đường xích đạo elip nét đứt + điểm nhấn ánh sáng 3D).
   - Hỗ trợ tô màu theo 5 màu chuẩn ở Mục 2 và hiển thị nhãn tên khối khi tương tác.
3. `tvPlaceValue1000Html_(cfg)`
   - Dùng cho các bài số đến 1 000 / Đơn vị–Chục–Trăm–Nghìn / Số tròn trăm, tròn chục (`B48–B49` nếu khớp master spec).
   - Hiển thị trực quan tấm 100, thanh 10, khối lẻ 1 kèm bảng cột Trăm – Chục – Đơn vị (hoặc Nghìn).

## 5. Quy chuẩn từng bài (`toan_b37` – `toan_b49`)
- Mỗi bài có đủ: tiêu đề, 3 ý tóm tắt có thẻ `<strong>` từ khóa, mô hình trực quan trong `#mathFullScreen`, ít nhất 1 nút tương tác `[data-ml-tv-act="..."]`, và vùng `#mlTheoryStatus`.
- **Không lộ đáp án trước khi bấm nút.**
- Mọi giá trị `data-ml-tv-act` mới đều phải được xử lý trong `xuLyTuongTacLyThuyet_` (click delegation đã có sẵn).

## 6. Cổng nghiệm thu bắt buộc (chạy lần lượt, 100% PASS)
1. `node tools/kiem-duyet-ly-thuyet-b01-b49.cjs`
2. `node tools/kiem-duyet-lo-trinh-dong.cjs`
3. `node qa/p1-4/test_p1_4_b_final_source_lock.cjs`
4. `node qa/be-hoc-tts-v2/tts-v2.test.cjs`
5. `git --no-pager diff --stat` (xác nhận chỉ sửa `21_LyThuyetToan.html`, **không tự `git push`**).