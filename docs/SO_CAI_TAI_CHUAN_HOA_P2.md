# SỔ CÁI THỰC THI & TRUY VẾT TÁI CHUẨN HÓA (MỐC P2.0)

> Tệp sinh tự động từ `docs/p2-ledger.json` — không chỉnh sửa tay trực tiếp.

- **Cập nhật lần cuối:** 2026-12-03T17:42:33.543Z
- **Tiến độ hoàn thành:** **17 / 17** hạng mục
- **Đang thực hiện (`IN_PROGRESS`):** Không có
- **Đang vướng (`BLOCKED`):** Không có

## Mục Ghi Nhớ Làm Sau (Đúng Thời Điểm)

- **[NB_TOAN2_KNTT_SPEC] Dựng sổ Gemini Notebook chuyên biệt cho Bộ Chuẩn & Đặc Tả Toán 2 KNTT** — Trạng thái: `DEFERRED_FOR_LATER` | Thời điểm phù hợp: Sau khi hoàn tất nền tảng Sổ Cái / rào kiểm thử và chuẩn bị lập đặc tả bài/cụm bài mới | Ghi chú: Chỉ nạp nguồn chuẩn đã chốt, quy ước 3 nhịp đọc, quy tắc khít lưới và bảng đặc tả từng bài; tách biệt tài liệu nháp cũ.

## Bảng Chi Tiết Hạng Mục Theo Phân Cấp

| Mã | Bước / Nhóm | Hạng mục | Trạng thái | Commit / Bằng chứng |
| :--- | :--- | :--- | :---: | :--- |
| **B0.N1.H1** | Bước 0 / Nhóm 0.1: Hệ thống Sổ Cái Hai Tầng | Khởi tạo docs/p2-ledger.json với cây phụ thuộc và 14 trường chuẩn | `DONE` | Khởi tạo thành công p2-ledger.json |
| **B0.N1.H2** | Bước 0 / Nhóm 0.1: Hệ thống Sổ Cái Hai Tầng | Tạo công cụ dòng lệnh tools/ledger-cli.cjs và tự sinh docs/SO_CAI_TAI_CHUAN_HOA_P2.md | `DONE` | Tạo ledger-cli.cjs và sinh bảng Markdown thành công |
| **B0.N1.H3** | Bước 0 / Nhóm 0.1: Hệ thống Sổ Cái Hai Tầng | Tạo hàm ghi nhật ký đồng bộ vào Tab 99_Nhat_Ky_P2 trên Google Sheets | `DONE` | Tạo NhatKyP2.gs (LockService + ghi mảng 2D) |
| **B0.N2.H1** | Bước 0 / Nhóm 0.2: Kiểm kê Khóa Hash, CI & Kho Mã | Quét chỉ đọc toàn bộ .github/workflows và qa/ để lập bản đồ file khóa hash | `DONE` | Đã lập bản đồ workflow & tệp khóa hash P1.4 |
| **B0.N2.H2** | Bước 0 / Nhóm 0.2: Kiểm kê Khóa Hash, CI & Kho Mã | Phân loại các tệp khóa hash vào 3 Lát cắt mở khóa (Backend, Renderer, CSS/Vỏ) | `DONE` | Đã phân loại rõ 3 lát cắt Backend / Renderer / CSS |
| **B0.N2.H3** | Bước 0 / Nhóm 0.2: Kiểm kê Khóa Hash, CI & Kho Mã | Kiểm kê nhánh Git và thư mục tools/ (Giữ lõi / Lưu trữ / Dọn rác) | `DONE` | Ghi nhận 204 nhánh remote & 7 script lõi tools/ |
| **B0.GATE** | Bước 0 / Chốt Cổng Bước 0 | Chốt Cổng Bước 0 — sẵn sàng mở Bước 1 (Schema + Tests + Playwright) | `DONE` | Hoàn tất Bước 0 — sẵn sàng sang Bước 1 |
| **B1.N1.H1** | Bước 1 / Nhóm 1.1: JSON Schema Draft 2020-12 | Tạo bộ lược đồ schemas/ (authoring, 30-col lesson row, manifest, grading contract) | `DONE` | Tao 4 JSON Schema Draft 2020-12 trong schemas/ va kiem tra c |
| **B1.N2.H1** | Bước 1 / Nhóm 1.2: Characterization & Contract Tests | Viết Characterization Test cho B20, B21, B22 và Contract Test 6 cấu trúc chấm | `DONE` | Characterization toan_b22 (27 cau) va Contract 6 Primitives  |
| **B1.N3.H1** | Bước 1 / Nhóm 1.3: Playwright Visual + DOM Geometry + Axe WCAG | Dựng Harness cục bộ, kiểm tra hình học DOM/Axe (1366px & 390px) và workflow Docker Linux | `DONE` | Tao visual-harness.html, playwright-geometry-a11y.spec.cjs v |
| **B2.N1.H1** | Bước 2 / Lát cắt 1: Backend & Bảo mật P0 | Đối chứng song song kết quả chấm toan_b20 giữa ThanhTichMayChu.gs và TienDoHocTap.gs (6 cấu trúc) | `DONE` | Doi chung ThanhTichMayChu.gs va TienDoHocTap.gs (6 cau truc) |
| **B2.N1.H2** | Bước 2 / Lát cắt 1: Backend & Bảo mật P0 | Loại bỏ hoàn toàn answer, solutionPrompt và khóa chấm khỏi payload trả về Client tại KhoBaiHoc.gs | `DONE` | Go answer va solutionPrompt khoi payload Client tai KhoBaiHo |
| **B2.N1.H3** | Bước 2 / Lát cắt 1: Backend & Bảo mật P0 | Chặn đảo vế n1, n2 với phép trừ (-) và phép chia (:) trong word_problem & hợp nhất luồng chấm | `DONE` | Chan dao ve phep tru/chia trong ThanhTichMayChu.gs, mo khoa  |
| **B2.N2.H1** | Bước 2 / Lát cắt 2: Lõi Hiển thị & Đa toán tử | Hỗ trợ đa toán tử (+ - x :), đặt tính 3 chữ số và Rich-Text chống XSS trực tiếp tại 41_HienThiCauHoiToan.html | `DONE` | Giữ taoHienThiCauToan, hỗ trợ đa toán tử (+ - x :), đặt tính |
| **B2.N2.H2** | Bước 2 / Lát cắt 2: Lõi Hiển thị & Đa toán tử | Chuẩn hóa giao tiếp mount/getUserInput/destroy tại 19_KhongGianHocToan.html và dọn vá vòng trùng lặp | `DONE` | Chuẩn hóa giao tiếp mount/getUserInput/destroy tại 19_KhongG |
| **B2.N3.H1** | Bước 2 / Lát cắt 3: Hợp nhất CSS, Vỏ HTML & Chốt P2.0 | Hợp nhất CSS chuẩn vào 43_CSS_ThanhPhanBaiToan.html, dọn !important thừa và gỡ thành phần TEST/Lab ở GiaoDien.html | `DONE` | Hợp nhất CSS chuẩn (.ml-3digit) vào 43_CSS_ThanhPhanBaiToan. |
| **B2.GATE** | Bước 2 / Chốt Cổng Bước 2 (Mốc P2.0) | Chốt Mốc P2.0 — toàn bộ test Schema, Contract, Characterization và DOM/A11y vượt qua sau mở khóa lát cắt | `DONE` | Chốt Mốc P2.0 — 12/12 bộ test Schema, Contract, Characteriza |
