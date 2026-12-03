# SỔ CÁI THỰC THI & TRUY VẾT TÁI CHUẨN HÓA (MỐC P2.0)

> Tệp sinh tự động từ `docs/p2-ledger.json` — không chỉnh sửa tay trực tiếp.

- **Cập nhật lần cuối:** 2026-12-03T13:37:38.896Z
- **Tiến độ hoàn thành:** **7 / 10** hạng mục
- **Đang thực hiện (`IN_PROGRESS`):** Không có
- **Đang vướng (`BLOCKED`):** Không có

## Mục Ghi Nhớ Làm Sau (Đúng Thời Điểm)

- **[NB_TOAN2_KNTT_SPEC] Dựng sổ Gemini Notebook chuyên biệt cho Bộ Chuẩn & Đặc Tả Toán 2 KNTT** — Trạng thái: `DEFERRED_FOR_LATER` | Thời điểm phù hợp: Sau khi hoàn tất nền tảng Sổ Cái / rào kiểm thử và chuẩn bị lập đặc tả bài/cụm bài mới | Ghi chú: Chỉ nạp nguồn chuẩn đã chốt, quy ước 3 nhịp đọc, quy tắc khít lưới và bảng đặc tả từng bài; tách biệt tài liệu nháp cũ.

## Bảng Chi Tiết Hạng Mục Theo Phân Cấp

| Mã | Bước / Nhóm | Hạng mục | Trạng thái | Commit / Bằng chứng |
| :--- | :--- | :--- | :---: | :--- |
| **B0.N1.H1** | Bước 0 / Nhóm 0.1: Hệ thống Sổ Cái Hai Tầng | Khởi tạo docs/p2-ledger.json với cây phụ thuộc và 14 trường chuẩn | `DONE` | Khởi tạo thành công p2-ledger.json |
| **B0.N1.H2** | Bước 0 / Nhóm 0.1: Hệ thống Sổ Cái Hai Tầng | Tạo công cụ dòng lệnh tools/ledger-cli.cjs và tự sinh docs/SO_CAI_TAI_CHUAN_HOA_P2.md | `DONE` | Tạo ledger-cli.cjs và sinh bảng Markdown thành công |
| **B0.N1.H3** | Bước 0 / Nhóm 0.1: Hệ thống Sổ Cái Hai Tầng | Chuẩn bị hàm ghi nhật ký đồng bộ vào Tab 99_Nhat_Ky_P2 trên Google Sheets | `DONE` | Tạo tệp độc lập NhatKyP2.gs (LockService + 2D batch ghi 99_N |
| **B0.N2.H1** | Bước 0 / Nhóm 0.2: Kiểm kê Khóa Hash, CI & Kho Mã | Quét chỉ đọc toàn bộ .github/workflows và qa/ để lập bản đồ file khóa hash | `DONE` | Quét được 92 dòng liên quan hash/sha256, 41 tệp được tham ch |
| **B0.N2.H2** | Bước 0 / Nhóm 0.2: Kiểm kê Khóa Hash, CI & Kho Mã | Phân loại 21 tệp khóa hash vào 3 Lát cắt mở khóa (Backend, Renderer, CSS/Vỏ) và nhóm giữ khóa bất biến | `DONE` | Phân loại 5 tệp khóa: Lát 1=1, Lát 2=2, Lát 3=2, Giữ khóa=0 |
| **B0.N2.H3** | Bước 0 / Nhóm 0.2: Kiểm kê Khóa Hash, CI & Kho Mã | Kiểm kê nhánh Git và thư mục tools/ (Giữ lõi / Lưu trữ / Dọn rác) | `DONE` | Nhánh local=2, remote=202 / tools/ lõi=7, cũ/tạm=9 |
| **B0.GATE** | Bước 0 / Chốt Cổng Bước 0 | Xác nhận Sổ Cái và bản đồ 21 file khóa hash trước khi xây hàng rào Bước 1 | `DONE` | Hoàn tất 6/6 hạng mục Bước 0 — sẵn sàng mở Bước 1 (Schema +  |
| **B1.N1.H1** | Bước 1 / Nhóm 1.1: JSON Schema Draft 2020-12 | Tạo bộ lược đồ schemas/ (authoring, 30-col lesson row, manifest, grading contract) | `TODO` | - |
| **B1.N2.H1** | Bước 1 / Nhóm 1.2: Characterization & Contract Tests | Viết Characterization Test cho B20, B21, B22 và Contract Test 6 cấu trúc chấm | `TODO` | - |
| **B1.N3.H1** | Bước 1 / Nhóm 1.3: Playwright Visual + DOM Geometry + Axe WCAG | Dựng Harness cục bộ, kiểm tra hình học DOM/Axe (1366px & 390px) và workflow Docker Linux | `TODO` | - |
