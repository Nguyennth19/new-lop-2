# BÁO CÁO TỔNG THỂ KIỂM TOÁN, ĐỊNH HƯỚNG KIẾN TRÚC & KẾ HOẠCH TÁI CHUẨN HÓA HỆ THỐNG `new-lop-2` (MỐC P2.0 → 75 BÀI → 1.000+ BÀI)

Tài liệu này tổng hợp kết quả kiểm toán kiến trúc chuyên sâu, đối chiếu phản biện độc lập về UX/UI tiểu học, chuẩn hóa quy trình Nhà máy Học liệu 4 tầng, thiết lập **Sổ Cái Truy Vết Thực Thi (Single Execution Ledger)** theo nguyên tắc *"làm đến đâu ghi vào cơ sở dữ liệu đến đó"*, và phân rã toàn bộ công việc chỉnh sửa thành **6 Bước – 19 Nhóm – 52 Hạng mục** có tiêu chí nghiệm thu định lượng để loại bỏ triệt để tình trạng sửa tay từng bài và hiệu ứng "vá chỗ này hỏng chỗ khác".

---

## PHẦN I. ĐÁNH GIÁ HIỆN TRẠNG TỔNG THỂ

### 1. Năm nút thắt kiến trúc gốc rễ trên 3 bài thí điểm (`B20`, `B21`, `B22`)

| # | Nút thắt gốc rễ | Biểu hiện thực tế đã xảy ra | Hệ quả nếu nhân bản lên 75 → 1.000+ bài |
| :-: | :--- | :--- | :--- |
| **1** | **Khóa byte (`git hash-object`) trên 21 tệp mã nguồn đang phát triển** | Phải vá vòng dấu `-` qua `83_Visual_Orchestrator.html` và đè `!important` trong `82_CSS_OrchestratorModules.html` gây dính ô `D2`, đè chữ `nhớ`, mất padding khung; `KhoBaiHoc.gs` bị khóa khiến payload vẫn rò trường `answer` và `solutionPrompt` xuống trình duyệt. | Phản mẫu *Change-Detector Tests*: mỗi phép tính mới (`×`, `:`, 3 chữ số) lại chồng thêm lớp vá vòng, CSS và DOM sidecar xung đột không thể kiểm soát. |
| **2** | **Thiếu lược đồ hợp đồng đơn nguồn (Single Schema Contract)** | Lệch cấu trúc `left`/`right` ở `D7` gây lỗi biên dịch; `B22` từng phải ép tính nhẩm sang lời văn; `ThanhTichMayChu.gs` gắn cứng `'toan_b20'` và công thức nhớ phép cộng; `word_problem` cho phép đảo vế `n1, n2` làm sai phép trừ/chia. | Chỉ cần đổi 1 tên khóa trong `lesson-compiler.cjs` sẽ làm hỏng âm thầm hàng trăm bài đã phát hành. |
| **3** | **Bẫy bộ nhớ đệm 3 tầng & Đồng bộ thiếu định danh bất biến** | Đẩy JSON lên `data-lessons` nhưng Web App vẫn kẹt bản cũ do Fastly CDN trước `raw.githubusercontent.com` giữ cache 5 phút (`max-age=300`) chồng lên `PropertiesService` (`GH_VER_*`) và `CacheService` (`kho_bai_*`, `kho_lo_trinh_v1`). | Ở quy mô lớn, trạng thái dữ liệu nửa cũ nửa mới cực khó truy vết và hoàn tác. |
| **4** | **Mù kiểm định hiển thị tự động & Biên soạn thủ công từng JSON** | Mọi Hard Gate V1–V3 chỉ kiểm tra tĩnh trên văn bản nên 100% lỗi hình học giao diện (ô dính, dấu màu vàng chìm nền, sơ đồ bị bóp nhỏ, rớt lưới `4` thẻ / `3` hộp, lặp 2 khối `D3`/`D7`) đều lọt qua CI, buộc soi ảnh chụp bằng mắt. | Chi phí nhân công tăng tuyến tính đến bậc hai $O(N^2)$; không thể tự kiểm soát hàng nghìn bài. |
| **5** | **Phân mảnh kho mã, nhánh Git & Dữ liệu nguồn** | Tồn tại nhiều thế hệ Google Sheets, >170 nhánh cục bộ, hàng chục script dùng một lần trong `tools/`, lệch nhánh `main` với `be-hoc` khiến bên kiểm toán thứ 3 soi nhầm nhánh. | Dễ sửa nhầm bản cũ, xung đột lịch sử và mất khả năng bàn giao/phối hợp đa tác tử AI. |

### 2. Ngưỡng gãy định lượng của hạ tầng GAS / Google Sheets / GitHub

Mô phỏng định lượng trên chuẩn **27 câu/bài**, **30 cột `A:AD`** (`~1,55 KB/dòng`, `UrlFetchApp` trung bình `0,35 giây/tệp`) xác định chính xác các mốc giới hạn kỹ thuật cứng:

| Mốc quy mô | Dòng `04_Cau_hoi` | Quét toàn bảng (Full Scan) | Cache lộ trình `kho_lo_trinh_v1` (Trần 100 KB) | Đồng bộ In-Memory Batch (Trần 360 giây) | Ngưỡng gãy & Kết luận hạ tầng |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **3 bài** *(hiện tại)* | 81 | 0,12 MB | ~1 KB | ~2 giây | Mọi điểm nghẽn bị che khuất do dung lượng quá nhỏ. |
| **60 bài** *(nếu giữ Policy JSON)* | 1.620 | 2,45 MB | **> 100 KB (VỠ)** | ~25 giây | Vỡ trần `CacheService` 100 KB nếu nhúng Policy vào lộ trình. |
| **75 bài** *(Toán 2, đã bỏ Policy)* | 2.025 | 3,07 MB | **18,1 KB (ĐẠT)** | **~30,8 giây (ĐẠT)** | **Đạt yêu cầu vận hành Giai đoạn 1** cho gia đình/lớp nhỏ. |
| **375 bài** *(Tiểu học 1–5)* | 10.125 | 15,33 MB | **90,1 KB (Cảnh báo đỏ)** | ~148 giây | Sát trần 100 KB; mỗi lần trượt cache đọc 15,3 MB gây trễ nặng. |
| **414 – 1.000 bài** | 27.000 | 40,87 MB | **240,1 KB (VỠ)** | **391,5 giây (VỠ)** | Vỡ đồng thời trần 100 KB `CacheService` và trần 6 phút thực thi GAS. |
| **3.000 bài** | 81.000 | **122,61 MB (VỠ)** | > 700 KB (VỠ) | > 1.150 giây (VỠ) | Vượt trần kích thước tệp Google Sheets (100 MB). |

**Bốn giới hạn ngầm bổ sung bắt buộc quản trị:**
1. **Trần 200 phiên bản (Versions) của Google Apps Script:** Nhịp deploy 7–14 lần/tuần sẽ làm cạn 200 phiên bản chỉ sau 3,3–6,6 tháng.
2. **Trần 95–100 KB/bài của `CacheService`:** Một bài 51 câu kèm SVG nhúng như `B20` đã nặng ~92 KB, sát ngưỡng cắt cache.
3. **Giới hạn đồng thời của GAS Web App:** Phản hồi `doGet`/`doPost` giới hạn 30 giây; `google.script.run` tối đa 10 lệnh song song (6 trên Firefox); toàn tài khoản tối đa 30 tiến trình song song.
4. **Giới hạn dung lượng kho GitHub:** Khuyến nghị giữ repo `< 1 GB` (hiện `new-lop-2` đã ~168 MB do chứa 332 WebP + 288 PNG gốc); tiếp tục lưu hàng nghìn ảnh trực tiếp trong Git sẽ làm nghẽn clone và CI.

### 3. Phân tầng 3 cấp độ bằng chứng UX/UI (Rút ra từ phản biện độc lập)

Mọi quy tắc giao diện trong dự án phải phân định rõ ràng thành 3 tầng, không trộn lẫn cảm tính thành luật cứng:

| Cấp độ bằng chứng | Danh sách tiêu chuẩn cụ thể | Cơ chế thực thi trong dự án |
| :--- | :--- | :--- |
| **Tầng A — Tiêu chuẩn khoa học bắt buộc (Khóa cứng trên CI)** | Tương phản chữ & dấu toán học **WCAG AAA ≥ 7:1**; hỗ trợ song song **Chạm-chọn (Tap) & Kéo-thả (Drag)** (NN/g); vùng chạm lớn (`≥ 52 px`, đệm `≥ 12 px`); **tín hiệu kép Màu + Biểu tượng (`✓`/`↺`)** dùng cặp an toàn mù màu Đỏ–Xanh (~8% nam Âu–Mỹ, ~4–5% nam Đông Á); không dùng đồng hồ đếm ngược gây lo âu; chữ **`Andika`** có `a/g` một tầng và tách `I/l/1` (không gộp `Be Vietnam Pro` vào nhóm `a/g` một tầng). | Chặn cứng tự động qua `@axe-core/playwright`, kiểm tra hình học DOM và Content Linter. |
| **Tầng B — Kinh nghiệm thiết kế (Heuristics — Chuẩn mặc định, được phép tinh chỉnh)** | Quy tắc khít lưới (`3`/`6` đặt tính, `2`/`4` nhóm tính nhẩm, `3` lựa chọn `D4`), tối đa 1 khối `D3`/`D6`/`D7` mỗi LV, 6–12 câu/LV, 3 nhịp đọc lời văn, rút giàn giáo nhấn mạnh `LV1→LV3`, nút nổi 3D mềm, bộ màu cầu vồng dịu. | Khóa ở mức cảnh báo/mặc định trong Linter V3–V4; có thể cập nhật khi có dữ liệu thực nghiệm. |
| **Tầng C — Giả thuyết chưa có chứng cứ cứng (Cấm dùng làm lý do đảo giao diện)** | Thời lượng tập trung cứng 8–12 phút (thực tế quy tắc 2–3 phút/tuổi cho ~16–24 phút cho trẻ 7–8 tuổi — tức tổng 3 LV của 1 bài); nhận định *"nền ấm giảm mỏi mắt"*, *"xanh dương ổn định nhịp tim"*, *"bé trai ghét pastel"*. | Loại bỏ khỏi tài liệu chuẩn kỹ thuật; chỉ kiểm chứng bằng A/B test trên học sinh thật. |

---

## PHẦN II. ĐỊNH HƯỚNG KIẾN TRÚC TỐI ƯU

### 1. Mô hình Nhà máy Học liệu 4 Tầng Độc Lập

Chuyển đổi hoàn toàn từ mô hình *"soạn tay từng tệp JSON + vá vòng DOM/CSS"* sang chuỗi một chiều gồm **4 tầng độc lập, giao tiếp bằng hợp đồng cứng**:

* **Tầng 1 — Đồ thị Tri thức Chương trình (1EdTech CASE 1.1):** Mô hình hóa trọn bộ 75 bài Toán 2 KNTT theo Thông tư 32/2018/TT-BGDĐT (3 mạch: *Số & Phép tính*, *Hình học & Đo lường*, *Thống kê & Xác suất*) thành tệp máy đọc được (`CFItem`, `CFAssociation: isChildOf / precedes / covers`), khóa chặt biên độ số (`≤20`, `≤100`, `≤1.000`, nhớ không quá 1 lượt, chỉ bảng nhân/chia 2 và 5, lời văn 1 bước).
* **Tầng 2 — Bộ Sinh Tham Số (Parametric AIG) & Xác Minh Lai Thần kinh – Ký hiệu:** Tách **Biến gốc (Radicals)** (quyết định độ khó toán học) khỏi **Biến bề mặt (Incidentals)** (đối tượng kho ảnh WebP/Fluent). Sinh số liệu, kiểm tra nghiệm duy nhất (`missing_digit`) và tạo phương án nhiễu lỗi sai học sinh **BUGGY** (có khử trùng lặp) bằng mã xác định 100%; chỉ dùng LLM để viết câu lời văn 3 nhịp xoay quanh bộ số + `asset_id` đã chốt, sau đó hậu kiểm số học xác định 100%.
* **Tầng 3 — Lõi Hiển Thị 10D (`D1–D10`) & Bộ Chấm Máy Chủ 6 Cấu Trúc Đáp Án Gốc:** Chung một nguồn sự thật là **JSON Schema Draft 2020-12** (`Ajv`). Giao tiếp widget tuân theo chuẩn **QTI 3.0 / PCI** (`mount → getUserInput → destroy`), chấm điểm tách hẳn ở máy chủ kiểu **Khan Academy `perseus-score`** (tuyệt đối Zero-Leak, không trả `answer` hay `solutionPrompt` xuống Client).
* **Tầng 4 — Tháp Kiểm Định Tự Động 5 Tầng & Phát Hành Bất Biến:** Schema/Linter → Bộ giải toán + `fast-check` (Property-Based Test) → Contract Test 6 Cấu trúc + `Stryker` Mutation (≥80%) → Playwright Visual Regression + DOM Geometry + `@axe-core/playwright` trên Docker Linux (`1366px` & `390px`) → Thử nghiệm 5–10 học sinh lớp 2 + Xuất bản URL ghim Commit SHA bất biến.

### 2. Chiến lược 2 Giai Đoạn Hạ Tầng & Ranh Giới Khóa Hash Mới

* **Giai đoạn 1 (Mốc 3 → 75 bài Toán 2):** Giữ hạ tầng **GAS + Google Sheets** ($0/tháng) sau khi xử lý 3 điểm: (1) ghim URL tải bài theo Commit SHA bất biến để xóa bẫy cache 5 phút, (2) tách Policy JSON khỏi `kho_lo_trinh_v1` (còn ~18,1 KB), (3) kiểm soát chặt số lần deploy phiên bản GAS.
* **Giai đoạn 2 (Trước mốc 150–300 bài → 1.000+ bài đa lớp):** Di chuyển theo mô hình Strangler Fig sang **Cloudflare Pages** (Web App, băng thông tĩnh không giới hạn) + **Cloudflare R2** (kho WebP/SVG & JSON bất biến, 10 GB Free, $0 egress) + **Cloudflare D1 / Workers** (5 triệu lượt đọc/ngày Free, chấm máy chủ & tiến độ) + **Git-based CMS (Keystatic / Decap)** sinh biểu mẫu từ JSON Schema và mở PR trực tiếp.
* **Ranh giới Khóa Hash mới (Mốc P2.0):**
  * **MỞ KHÓA BYTE (`git hash-object`):** Đối với mã nguồn ứng dụng đang sống (`*.html`, `*.gs`, `*.css`, `*.js`) — thay thế bằng **Characterization Tests + Contract Tests + Playwright Visual Gate** trước khi mở từng lát cắt.
  * **GIỮ NGUYÊN KHÓA SHA-256:** Đối với tài sản nhị phân bất biến (288 PNG gốc, 332 WebP nghiệm thu) và các tệp JSON bài học đã đóng gói phiên bản trên `data-lessons`.

---

## PHẦN III. QUY TẮC SỔ CÁI TRUY VẾT & CƠ CHẾ "LÀM ĐẾN ĐÂU GHI ĐẾN ĐÓ"

Để tuyệt đối **không nhầm lẫn, không làm lặp lại, không bỏ sót hạng mục và không bị gãy giữa chừng** qua nhiều phiên làm việc, dự án áp dụng cơ chế **Sổ Cái Thực Thi Hai Tầng (Dual-Layer Single Execution Ledger)**.

### 1. Kiến trúc Sổ Cái 2 Tầng (CSDL Git + CSDL Google Sheets)

1. **Tầng 1 — Sổ Cái Nguồn Sự Thật Trong Kho Mã (nhánh chính `be-hoc`):**
   * **`docs/p2-ledger.json`** *(máy đọc/ghi tự động)*: Cơ sở dữ liệu có cấu trúc chứa toàn bộ danh mục Bước → Nhóm → Hạng mục (`B0.N1.H1` → `B6.N3.H2`), trạng thái, bằng chứng, mã commit, PR URL, danh sách file tác động và điểm khôi phục (`resume_checkpoint`).
   * **`docs/SO_CAI_TAI_CHUAN_HOA_P2.md`** *(tự động sinh ra từ `p2-ledger.json`, cấm sửa tay)*: Bảng tổng quan tiếng Việt dễ đọc bằng mắt cho người quản lý dự án rà soát tiến độ % và lịch sử thay đổi.
   * **`tools/ledger-cli.cjs`**: Công cụ dòng lệnh chuẩn để đọc trạng thái hiện tại (`status`), chốt bắt đầu hạng mục (`start`), ghi nhận kết quả kèm bằng chứng test (`complete` / `fail`), tự sinh lại file `.md` và khóa chống ghi đè trạng thái sai luồng.
2. **Tầng 2 — Sổ Nhật Ký Vận Hành Trong Google Sheets (Tab `99_Nhat_Ky_P2`):**
   * Đồng bộ tự động mỗi khi chạy hàm đồng bộ GAS (`epDongBoTatCaBaiHocTuGitHub()` hoặc `ghiNhatKyTrienKhaiP2_()`), bọc trong `LockService` và ghi hàng loạt mảng 2D, lưu vết: `ThoiGian`, `MaHangMuc`, `PhienBanCodeSHA`, `PhienBanDataSHA`, `SoBaiDongBo`, `KetQuaHardGate`, `TrangThaiCache`, `GhiChuLoi`.

### 2. Cấu trúc Bản Ghi Chuẩn Của Từng Hạng Mục Trong `docs/p2-ledger.json` (14 Trường Bắt Buộc)

| STT | Tên trường | Kiểu dữ liệu | Ý nghĩa & Quy tắc kiểm tra |
| :-: | :--- | :--- | :--- |
| 1 | `task_id` | String | Mã duy nhất phân cấp (VD: `B1.N1.H1`, `B2.N1.H2`). |
| 2 | `step` / `group` | String | Thuộc Bước nào, Nhóm nào. |
| 3 | `title` | String | Tên hạng mục ngắn gọn, rõ đầu ra. |
| 4 | `status` | Enum | Chỉ nhận 1 trong 5 giá trị: `TODO`, `IN_PROGRESS`, `BLOCKED`, `VERIFIED`, `DONE`. |
| 5 | `depends_on` | Array | Danh sách `task_id` bắt buộc phải đạt `DONE` trước khi mở khóa hạng mục này. |
| 6 | `target_files` | Array | Danh sách chính xác các file được phép chạm (chống sửa lan). |
| 7 | `branch` | String | Nhánh làm việc (`be-hoc`, `data-lessons`, hoặc nhánh PR tạm). |
| 8 | `started_at` / `updated_at` | ISO-8601 | Thời điểm bắt đầu và cập nhật gần nhất. |
| 9 | `pr_url` | String | Đường dẫn PR trên GitHub (bắt buộc cho mọi thay đổi code). |
| 10 | `commit_sha` | String | Mã Commit SHA 40 ký tự đã kiểm chứng. |
| 11 | `verification_cmd` | String | Lệnh test tự động đã chạy để nghiệm thu. |
| 12 | `verification_result` | Object | `{ pass: boolean, summary: string, metrics: object }`. |
| 13 | `rollback_ref` | String | Mã Commit SHA trước đó hoặc lệnh hoàn tác tức thì nếu gặp sự cố. |
| 14 | `notes` / `error_log` | String | Ghi chú quyết định kỹ thuật hoặc dấu vết lỗi nếu trạng thái là `BLOCKED`. |

### 3. Sáu Luật Vận Hành Sổ Cái Bắt Buộc (Chống Gãy Giữa Chừng)

1. **Luật Pre-Flight (Đọc trước khi làm):** Đầu mỗi phiên làm việc, bắt buộc chạy `node tools/ledger-cli.cjs status` để xác định chính xác hạng mục đang dở (`IN_PROGRESS` / `BLOCKED`) hoặc hạng mục tiếp theo hợp lệ (`depends_on` đã `DONE`). Cấm làm nhảy cóc.
2. **Luật Đơn Nhiệm Nguyên Tử (1 Hạng mục = 1 PR / 1 Commit sạch):** Không gộp nhiều nhóm khác bản chất vào cùng 1 PR. Nếu một bước thất bại giữa chừng, ghi trạng thái `BLOCKED` kèm `error_log` vào Sổ Cái thay vì xóa dấu vết.
3. **Luật Auto-Log Cuối Script:** Mọi script triển khai tự động bắt buộc gọi `ledger-cli.cjs` ở bước cuối để cập nhật `p2-ledger.json` và sinh lại `SO_CAI_TAI_CHUAN_HOA_P2.md` ngay trong cùng PR đó.
4. **Luật Bằng Chứng Độc Lập (`VERIFIED → DONE`):** Chỉ chuyển sang `DONE` khi đủ cả 3 điều kiện: (a) CI GitHub xanh 100% và đã merge PR, (b) đã đồng bộ sạch về máy cục bộ (`git pull --ff-only`), và (c) đã kéo về GAS/Sheets + ghi nhận 1 dòng xác nhận vào Tab `99_Nhat_Ky_P2` (nếu có đụng code GAS hoặc dữ liệu).
5. **Luật Không Trùng Lặp (Idempotency):** Mọi script sửa tệp đều phải kiểm tra trạng thái hiện tại trước khi ghi để chạy lại 2 lần vẫn ra kết quả y hệt, không nhân đôi block CSS/JS/JSON.
6. **Luật Chốt Cổng (Gate Lock):** Giữa các Bước lớn (đặc biệt cuối Bước 1, cuối Bước 2, cuối Bước 5) có **Hạng mục Chốt Cổng** — chỉ khi 100% hạng mục con của Bước trước là `DONE` thì Bước sau mới được chuyển sang `IN_PROGRESS`.

---

## PHẦN IV. LỘ TRÌNH CHỈNH SỬA CHI TIẾT (PHÂN CẤP BƯỚC → NHÓM → HẠNG MỤC)

---

### BƯỚC 0: THIẾT LẬP SỔ CÁI TRUY VẾT & KIỂM KÊ TOÀN DIỆN NỀN TẢNG *(Chỉ đọc + dựng hệ thống ghi chép, chưa sửa code chạy thật)*

#### Nhóm 0.1: Xây dựng Hệ thống Sổ Cái Hai Tầng (Git Ledger + Sheets Log)
* **Hạng mục `B0.N1.H1` — Khởi tạo `docs/p2-ledger.json` & `docs/SO_CAI_TAI_CHUAN_HOA_P2.md`:** Nạp toàn bộ 52 hạng mục của 6 Bước vào `p2-ledger.json` với trạng thái khởi đầu `TODO`, kèm cây phụ thuộc `depends_on` cứng.
* **Hạng mục `B0.N1.H2` — Viết công cụ `tools/ledger-cli.cjs`:** Hỗ trợ các lệnh `status`, `next`, `start <id>`, `verify <id>`, `done <id>`, `block <id>`, `render-md`; tự kiểm tra `depends_on` (chặn làm nhảy bước) và tự xuất bảng Markdown tiến độ.
* **Hạng mục `B0.N1.H3` — Bổ sung hàm ghi nhật ký `99_Nhat_Ky_P2`:** Chuẩn bị cấu trúc 8 cột nhật ký đồng bộ trên Google Sheets (bọc `LockService`, ghi mảng 2D, lưu SHA code & data mỗi lần chạy).

#### Nhóm 0.2: Kiểm kê Đầy Đủ 21 File Khóa Hash, 20 Workflow CI & Rác Kho Mã
* **Hạng mục `B0.N2.H1` — Quét bản đồ khóa hash:** Lập danh sách chính xác 100% các tệp đang bị ghim `git hash-object` / SHA-256 trong toàn bộ `.github/workflows/*.yml` và `qa/**/*.cjs`, đối chiếu file nào bị workflow nào khóa.
* **Hạng mục `B0.N2.H2` — Phân nhóm 21 file theo 3 Lát cắt mở khóa:** Phân loại rõ file nào thuộc **Lát cắt 1 (Backend/Grader)**, **Lát cắt 2 (Renderer/Logic Client)**, **Lát cắt 3 (CSS/Vỏ HTML)** và tài sản nào **giữ khóa bất biến**.
* **Hạng mục `B0.N2.H3` — Kiểm kê nhánh Git & thư mục `tools/`:** Liệt kê toàn bộ nhánh cục bộ/từ xa dư thừa và 65 script cũ trong `tools/` để phân loại *Giữ lõi / Lưu trữ Archive / Xóa sạch* ở Bước 3.
* **Chốt Cổng Bước 0 (`B0.GATE`):** Sổ Cái hoạt động chuẩn, có bảng ánh xạ đầy đủ 21 file ↔ workflow CI được ghi nhận vào `docs/p2-ledger.json` trước khi động đến bất kỳ tệp ứng dụng nào.

---

### BƯỚC 1: XÂY DỰNG HÀNG RÀO BẢO VỆ TRƯỚC KHI MỞ KHÓA *(Schema-First + Characterization Tests + Playwright Visual Gate)*

> **Nguyên tắc sống còn:** Tuyệt đối **chưa mở khóa 21 file** ở bước này. Bước 1 chỉ thêm các bộ luật, lược đồ và bài kiểm thử tự động mới để dựng sẵn "lưới an toàn" đo lường chính xác hành vi hiện tại.

#### Nhóm 1.1: Thiết lập Hợp đồng Dữ liệu Đơn nguồn (JSON Schema Draft 2020-12 + Ajv)
* **Hạng mục `B1.N1.H1` — Xây dựng bộ lược đồ `schemas/` chuẩn Draft 2020-12:** Tạo 4 file lược đồ gốc:
  1. `schemas/authoring.schema.json` (đầu vào biên soạn cho đủ 10 dạng `D1–D10`).
  2. `schemas/lesson-row-30col.schema.json` (đầu ra 30 cột `A:AD` + xác thực từng `public_variant_json` của `D3–D10` theo từng `renderer_id`, chặn tuyệt đối lỗi kiểu `D7` thiếu object `left`/`right`).
  3. `schemas/manifest.schema.json` (ràng buộc `version`, `sha256`, `commit_sha`, `question_count`).
  4. `schemas/grading-contract.schema.json` (hợp đồng đầu vào/đầu ra cho 6 Cấu trúc Đáp án Gốc).
* **Hạng mục `B1.N1.H2` — Cài đặt `ajv` & `ajv-formats` làm Cổng chặn số 1:** Tích hợp xác thực Schema vào đầu vào và đầu ra của `tools/lesson-compiler.cjs`, `tools/xuat-ban-bai-hoc.cjs` và `tools/kiem-duyet-du-lieu-bai-hoc.cjs`.
* **Hạng mục `B1.N1.H3` — Tạo kho Fixture chuẩn cho 10 dạng (`qa/fixtures/10d-golden/`):** Xây dựng dữ liệu mẫu chuẩn + dữ liệu độc hại (XSS, rò đáp án, sai kiểu dữ liệu) cho từng dạng `D1` đến `D10`.

#### Nhóm 1.2: Dựng Bộ Kiểm Thử Đặc Tả Hiện Trạng (Characterization & Contract Tests)
* **Hạng mục `B1.N2.H1` — Characterization Test cho `toan_b20`, `toan_b21`, `toan_b22`:** Viết `qa/p2/characterization-b20-b22.test.cjs` ghi nhận đầy đủ hành vi chấm đúng/sai, tính sao, giới hạn nhóm và kết xuất câu hỏi trên cả 3 bài neo hiện tại (gắn nhãn rõ 2 hành vi sai cần sửa ở Bước 2: payload rò `answer` và dấu `+` cứng).
* **Hạng mục `B1.N2.H2` — Consumer-Driven Contract Test xuyên chuỗi 6 Cấu trúc Chấm:** Viết `qa/p2/contract-6-primitives.test.cjs` kiểm chứng vòng khép kín `Authoring → Compiler → Orchestrator → Widget getUserInput → Server Grader` cho cả 6 cấu trúc (`EXACT_VALUE`, `SLOT_MAP`, `EQUATION_ANSWER`, `CHOICE_SET`, `PAIR_MAP`, `SEQUENCE_BUCKET/ROW_MAP`).
* **Hạng mục `B1.N2.H3` — Bộ test bảo mật Zero-Leak & Anti-XSS:** Viết `qa/p2/security-zero-leak-xss.test.cjs` kiểm tra từ chối 100% trường cấm (`answer`, `solutionPrompt`, `gradingKey`...) trong payload xuống trình duyệt và bơm 10 mẫu mã độc XSS vào ký hiệu Rich-Text.

#### Nhóm 1.3: Thiết lập Tầng 4 QA Giao Diện Tự Động (Playwright Visual + DOM Geometry + Axe WCAG)
* **Hạng mục `B1.N3.H1` — Dựng Harness chạy giao diện cục bộ không cần GAS:** Tạo bộ nạp trang test tĩnh (`qa/p2/visual-harness.html`) nạp trực tiếp `GiaoDien.html` + dữ liệu `B20/B21/B22` để Playwright chạy ổn định dưới 60 giây trên CI.
* **Hạng mục `B1.N3.H2` — Viết Khẳng định Hình học DOM tự động (`qa/p2/playwright-geometry-a11y.spec.cjs`):** Chạy trên 2 khung hình **Desktop `1366×768`** và **Mobile `390×844`**, tự động bắt 6 lỗi thực tế từng gặp:
  1. Tràn ngang (`scrollWidth <= innerWidth`).
  2. Giao cắt hình chữ nhật (`getBoundingClientRect()`) trong ma trận đặt tính `D2` (bắt ngay lỗi dính 2 ô kết quả hoặc ô `nhớ` đè chữ).
  3. Kích thước vùng chạm nút tương tác (`≥ 52 px`) và khoảng đệm (`≥ 12 px`).
  4. Kiểm tra Visual Tiering (`.ml-visual-data .ml-svg` rộng `≥ 70%` thẻ và cao `≥ 150 px`).
  5. Không lặp văn bản đề bài trong cùng thẻ, không còn nhãn kỹ thuật thừa (`Dạng nối cặp`, `Trắc nghiệm`, `Bài X:` trùng số tròn).
  6. Chạy **`@axe-core/playwright`** (0 lỗi WCAG 2.1/2.2 AA) và tự đo tương phản **≥ 7:1 (AAA)** cho đề bài và toàn bộ dấu `+ - × : =`.
* **Hạng mục `B1.N3.H3` — Workflow GitHub Actions chạy Playwright trong Docker Linux cố định:** Tạo `.github/workflows/p2-quality-gate.yml` chạy trọn bộ Tầng 1–4 trên container Docker Linux cố định (chụp ảnh chuẩn `toHaveScreenshot()` theo từng thẻ `D1–D10` bằng `pixelmatch`, `animations: 'disabled'`).
* **Chốt Cổng Bước 1 (`B1.GATE`):** Workflow `p2-quality-gate.yml` xanh 100% trên nhánh `be-hoc` và đã ghi nhận đầy đủ vào Sổ Cái.

---

### BƯỚC 2: MỞ KHÓA HASH THEO 3 LÁT CẮT DỌC (STRANGLER FIG — CHUYỂN LÊN MỐC P2.0)

> **Cách thức chỉnh sửa:** Mỗi Lát cắt là **1 PR độc lập, nhỏ gọn**. Trong cùng PR mở khóa file nào, phải **cập nhật đồng thời** workflow khóa hash cũ để gỡ kiểm tra byte của đúng nhóm file đó và chuyển chốt bảo vệ sang `p2-quality-gate.yml`. Hoàn tất xong Lát cắt 1 (merge + kéo GAS + verify Sổ Cái) mới làm Lát cắt 2.

#### Nhóm 2.1 (Lát cắt 1 — Backend, Bảo mật P0 & Hợp nhất Bộ Chấm Máy Chủ)
* **Tệp mở khóa:** `KhoBaiHoc.gs`, `ThanhTichMayChu.gs`, `TienDoHocTap.gs`.
* **Hạng mục `B2.N1.H1` — Đối chứng song song (Shadow Verification) `toan_b20`:** Chạy toàn bộ test chấm điểm `B20` đồng thời qua `ThanhTichMayChu.gs` (cũ) và `TienDoHocTap.gs` (6 Cấu trúc Đáp án Gốc) để chứng minh khớp 100% điểm số và số sao.
* **Hạng mục `B2.N1.H2` — Xử lý dứt điểm lỗ hổng bảo mật P0 tại `KhoBaiHoc.gs`:** Loại bỏ hoàn toàn `answer`, `solutionPrompt` và mọi khóa chấm khỏi payload trả về Client; chuyển `KhoBaiHoc.gs` chỉ trả dữ liệu công khai sạch đã qua schema.
* **Hạng mục `B2.N1.H3` — Sửa lỗi toán học phép trừ/chia & Hợp nhất 1 luồng chấm:** Sửa bộ chấm `word_problem` trong `TienDoHocTap.gs` để **chỉ cho phép giao hoán với `+` và `×`, cấm tuyệt đối đảo vế `n1, n2` với `-` và `:`**; gỡ bỏ nhánh hardcode `'toan_b20'` và công thức nhớ phép cộng cố định; chuẩn hóa mọi hàm ghi Sheet bọc `LockService` + ghi mảng 2D + `SpreadsheetApp.flush()` + ép `Date` sang chuỗi ISO.
* **Hạng mục `B2.N1.H4` — Cập nhật CI & Chốt Lát cắt 1:** Gỡ khóa byte của 3 tệp `.gs` trên, giữ nguyên khóa hash cho các tệp chưa mở; xác nhận `security-zero-leak-xss` + `contract-6-primitives` + `characterization-b20-b22` xanh 100%, kéo về GAS và ghi `DONE` vào Sổ Cái + Tab `99_Nhat_Ky_P2`.

#### Nhóm 2.2 (Lát cắt 2 — Lõi Hiển Thị Đa Toán Tử & Giao Tiếp Widget Chuẩn PCI)
* **Tệp mở khóa:** `41_HienThiCauHoiToan.html`, `19_KhongGianHocToan.html`, `23_ChonCauHoiToan.html`, `26_ChamCauHoiToan.html`, `39_DongBoTienDo.html`.
* **Hạng mục `B2.N2.H1` — Hỗ trợ đa toán tử gốc (`+ - × :`) & Đặt tính 3 chữ số:** Nâng cấp `41_HienThiCauHoiToan.html` để dựng trực tiếp dấu `q.op` cho cả `mental`, `vertical`, `missing_digit` và hỗ trợ đặt tính 3 chữ số (phạm vi 1.000 Toán 2 Tập 2), bổ sung chế độ nhiều ô trống cho `D1` (dãy số, bảng vào–ra).
* **Hạng mục `B2.N2.H2` — Đưa Bộ Chuyển Đổi Ký Hiệu Rich-Text chống XSS về lõi:** Di chuyển bộ phân tích `**đậm**`, `==từ khóa==`, `[[ràng buộc]]`, `\n` (thuần `createElement` + `createTextNode`, Zero `innerHTML`) từ sidecar `83_Visual_Orchestrator.html` vào trực tiếp bộ dựng lõi `41_HienThiCauHoiToan.html`.
* **Hạng mục `B2.N2.H3` — Chuẩn hóa giao tiếp Widget `D3–D9` theo hợp đồng PCI:** Chuẩn hóa giao tiếp giữa `19_KhongGianHocToan.html`, `39_DongBoTienDo.html` và `83_Visual_Orchestrator.html` qua API tường minh (`mount`, `getUserInput`, `destroy`) thay cho đọc chuỗi ngầm `dataset.g74State`; loại bỏ đoạn vá vòng `/* multi-op-sync-v2 */` trong `83_Visual_Orchestrator.html`.
* **Hạng mục `B2.N2.H4` — Làm rõ & Thu gọn hàm lọc bài `23_ChonCauHoiToan.html`:** Chuyển giới hạn lọc thành cấu hình khai báo từ metadata bài học (mặc định 1:1, chỉ giữ tương thích ngược rõ ràng nếu bài yêu cầu), bỏ nhánh cắt ngầm gây lệch lưới.
* **Hạng mục `B2.N2.H5` — Chốt Lát cắt 2:** Gỡ khóa byte nhóm file JS/HTML lõi, vượt 100% Playwright + Contract Test, kéo về GAS và cập nhật Sổ Cái.

#### Nhóm 2.3 (Lát cắt 3 — Hợp Nhất CSS Gốc, Dọn Vỏ `GiaoDien.html` & Đóng Mốc P2.0)
* **Tệp mở khóa:** `43_CSS_ThanhPhanBaiToan.html`, `GiaoDien.html`, `25_CSS_SuaBoCucBaiHoc.html`, `46_CSS_GiongDocToan.html`.
* **Hạng mục `B2.N3.H1` — Hợp nhất CSS sạch vào `43_CSS_ThanhPhanBaiToan.html`:** Đưa trực tiếp các chuẩn đã duyệt vào file CSS gốc (font `Andika`/`Nunito`, dấu phép tính 1 màu mực đậm ≥7:1, khung `TÓM TẮT` sạch thống nhất, Visual Tiering `DECORATIVE` 96px vs `DATA_VISUAL` rộng 100%, lưới `2×2` cho 4 lựa chọn, ẩn nhãn kỹ thuật thừa thẻ tương tác, giữ đúng bộ màu cầu vồng hài hòa & tỷ lệ ô vở `D2`).
* **Hạng mục `B2.N3.H2` — Dọn sạch `!important` trong `82_CSS_OrchestratorModules.html`:** Chỉ giữ trong `82_CSS` đúng style của các module `D3–D10`, xóa bỏ toàn bộ luật ghi đè chắp vá sang `43_CSS`.
* **Hạng mục `B2.N3.H3` — Dọn sạch `GiaoDien.html` & Gỡ bỏ thành phần TEST/Lab cũ:** Loại bỏ các khối nạp file test/demo dư thừa, bảo đảm thứ tự nạp gọn nhẹ; giữ lại duy nhất các workflow hành vi (P2.0) và khóa SHA-256 tài sản ảnh/dữ liệu, **loại bỏ hoàn toàn các workflow khóa byte code P1.4 cũ** để chấm dứt xung đột dây chuyền.
* **Chốt Cổng Bước 2 (`B2.GATE` — Đóng Mốc P2.0):** Toàn bộ mã nguồn sống sạch vá vòng, 0 lỗ hổng rò đáp án P0, Playwright + Axe WCAG + 100% test hành vi xanh trên cả `B20`, `B21`, `B22`; tạo Tag Git `v2.0.0-p2-baseline` và ghi `DONE` vào Sổ Cái.

---

### BƯỚC 3: TỐI ƯU ĐƯỜNG ỐNG CACHE, ĐỒNG BỘ GAS & QUY TRÌNH GIT (TBD)

#### Nhóm 3.1: Xóa Sổ Bẫy Cache 3 Tầng (Fastly 5 phút + `PropertiesService` + `CacheService`)
* **Hạng mục `B3.N1.H1` — Đổi cơ chế địa chỉ tải bài sang Commit SHA bất biến:** Cập nhật `tools/xuat-ban-bai-hoc.cjs` để ghi trường `commit_sha` / `immutable_url` (dạng `raw.githubusercontent.com/<owner>/<repo>/<40-char-sha>/data/lessons/...` hoặc `cdn.jsdelivr.net/gh/...`) vào `manifest.json` ngay sau khi tạo commit dữ liệu.
* **Hạng mục `B3.N1.H2` — Nâng cấp `DongBoGitHub.gs` đọc theo Commit SHA & Xóa cache nguyên tử:** Khi đồng bộ, đọc `manifest.json` bằng tham số chống cache, sau đó tải từng bài theo URL gắn Commit SHA bất biến (miễn nhiễm 100% cửa sổ 5 phút của Fastly), ghi hàng loạt vào `04_Cau_hoi` theo cơ chế In-Memory Batch, rồi xóa đồng loạt khóa `CacheService` liên quan và ghi nhật ký vào Tab `99_Nhat_Ky_P2`.

#### Nhóm 3.2: Tối Ưu Trần 100 KB `CacheService` & Trần 200 Phiên Bản GAS
* **Hạng mục `B3.N2.H1` — Cắt gọn `kho_lo_trinh_v1` cho mốc 75–150 bài:** Xác minh và tách hẳn `rendererPolicies` / dữ liệu nặng khỏi đối tượng lộ trình chung (đảm bảo `kho_lo_trinh_v1` < 25 KB cho 75 bài), chỉ nạp policy khi mở từng bài cụ thể (`kho_bai_<lesson_id>`).
* **Hạng mục `B3.N2.H2` — Tách mảnh cache cho bài nặng (> 85 KB) & Kiểm soát deploy GAS:** Bổ sung hàm kiểm tra dung lượng chuỗi JSON trước khi gọi `cache.put()` (nếu vượt 85 KB tự chia thành 2 chunk hoặc bỏ qua cache nhẹ nhàng thay vì ném lỗi); thiết lập quy ước chỉ tạo Version mới trên GAS theo từng mốc PR hoàn chỉnh (không tạo version rời rạc khi đang thử nghiệm) để không chạm trần 200 versions.

#### Nhóm 3.3: Chuẩn Hóa Kho Mã Theo Trunk-Based Development (TBD)
* **Hạng mục `B3.N3.H1` — Hợp nhất nhánh chính mặc định:** Xác lập 1 nhánh chính duy nhất cho mã nguồn (đồng bộ `main` và `be-hoc` để người mới và công cụ kiểm toán không bao giờ đọc nhầm nhánh), tách rõ nhánh `data-lessons` cho kho dữ liệu học liệu.
* **Hạng mục `B3.N3.H2` — Dọn dẹp nhánh thừa & 65 script rác trong `tools/`:** Xóa các nhánh PR cũ đã merge (bật chế độ *Automatically delete head branches* trên GitHub); rà soát thư mục `tools/`, chỉ giữ bộ công cụ lõi chính thức (`lesson-compiler.cjs`, `xuat-ban-bai-hoc.cjs`, `kiem-duyet-du-lieu-bai-hoc.cjs`, `kiem-duyet-he-thong.cjs`, `ledger-cli.cjs`, `aig-generator.cjs`), dọn bỏ hoặc chuyển sang thư mục lưu trữ các script vá một lần.
* **Hạng mục `B3.N3.H3` — Bổ sung Feature Flags cho widget mới (`D5`, `D8`, `D9`):** Khai báo bảng cờ tính năng (`FEATURE_FLAGS`) để phát triển trực tiếp trên nhánh chính qua PR nhỏ (< 200 dòng, tồn tại < 24 giờ) mà không cần tạo nhánh dài hạn.
* **Chốt Cổng Bước 3 (`B3.GATE`):** Đẩy thử 1 thay đổi nhỏ trên `data-lessons` → đồng bộ GAS lập tức nhận bản mới trong < 5 giây (0 lần kẹt cache), `kho_lo_trinh_v1` < 25 KB (mô phỏng 75 bài), repo sạch nhánh và script thừa.

---

### BƯỚC 4: XÂY DỰNG NHÀ MÁY HỌC LIỆU THAM SỐ HÓA (CASE GDPT 2018 + AIG + QA 5 TẦNG)

#### Nhóm 4.1: Mô Hình Hóa Đồ Thị Tri Thức 75 Bài Toán 2 KNTT (Chuẩn 1EdTech CASE 1.1)
* **Hạng mục `B4.N1.H1` — Xây dựng tệp chuẩn chương trình `du-lieu/curriculum/toan2-kntt-case.json`:** Số hóa đủ **14 chủ đề, 75 bài học (Tập 1: B1–36, Tập 2: B37–75)** theo cấu trúc `CFDocument` / `CFItem` / `CFAssociation` (`isChildOf`, `precedes`, `covers`), gắn biên độ cứng Thông tư 32 cho từng bài (`min_val`, `max_val`, `allowed_ops`, `carry_limit: 1`, `allowed_tables: [2, 5]`, `allowed_units`, `required_archetypes`).
* **Hạng mục `B4.N1.H2` — Kết nối ràng buộc CASE vào Content Linter:** Tự động chặn ngay tại Tầng 1 mọi câu hỏi dùng đơn vị chưa học (theo quan hệ `precedes`), vượt biên số, nhớ 2 lượt, dùng bảng nhân/chia ngoài `{2, 5}`, hoặc sắp xếp quá 4 số.

#### Nhóm 4.2: Xây Dựng Bộ Sinh Tham Số (Parametric AIG), Bộ Giải Xác Định & BUGGY Distractors
* **Hạng mục `B4.N2.H1` — Xây dựng thư viện Mô hình Câu hỏi `tools/aig/item-models/`:** Thiết kế các bộ sinh tham số xác định theo 4 họ cốt lõi của Toán 2:
  1. `add-sub-2digit-3digit.model.cjs` (Cộng/Trừ không nhớ & có nhớ 1 lượt phạm vi 20, 100, 1.000 — ví dụ sinh 360 cặp chuẩn cho B22, 1.260 cặp cho B23).
  2. `mul-div-2-5.model.cjs` (Bảng nhân 2, 5 và bảng chia 2, 5 + toán lời văn gấp/chia đều).
  3. `missing-digit-solver.model.cjs` (Sinh bài tìm chữ số bị giấu kèm **bộ giải vét cạn xác minh nghiệm duy nhất 100%**).
  4. `geometry-measure-stats.model.cjs` (Sinh tham số cho `D5` hình học, `D8` thước/đồng hồ, `D8A/B` cân/lít, `D9` biểu đồ tranh & xác suất `"chắc chắn / có thể / không thể"`).
* **Hạng mục `B4.N2.H2` — Xây dựng Bộ Tổng Hợp Nhiễu BUGGY có Khử Trùng (`tools/aig/buggy-distractors.cjs`):** Cài đặt các quy tắc lỗi thủ tục phổ biến của trẻ lớp 2 (quên nhớ/quên mượn, lấy chữ số lớn trừ chữ số nhỏ, nhầm dấu `+`/`-`, lệch 1 đơn vị), tự động khử trùng lặp (như trường hợp `52 - 7` hai lỗi cùng ra `55`) và xếp hạng chọn đúng 2 phương án nhiễu hợp lý nhất để ghép thành **3 lựa chọn chuẩn** cho `D4`.
* **Hạng mục `B4.N2.H3` — Bộ lắp ráp tự động khít lưới V3.0 (`tools/aig/lesson-assembler.cjs`):** Tự động chọn hạt giống xác định (`seed`), lắp ráp đủ `LV1 / LV2 / LV3` theo đúng luật khít lưới (`3`/`6` đặt tính, `2`/`4` nhóm nhẩm, tối đa 1 khối `D3`/`D6`/`D7` mỗi LV), bảo đảm không lặp cặp số giữa các câu trong cùng bài.

#### Nhóm 4.3: Dây Chuyền Sinh Toán Lời Văn Lai Thần Kinh – Ký Hiệu (Neuro-Symbolic Word Problems)
* **Hạng mục `B4.N3.H1` — Tầng Asset-First Binding (`tools/aig/asset-binder.cjs`):** Chọn trước `asset_id` từ kho 288 WebP hoặc 46 Fluent Emoji kèm danh từ + đơn vị đếm chuẩn tiếng Việt (biến bề mặt) rồi mới chuyển sang khâu sinh câu chữ.
* **Hạng mục `B4.N3.H2` — Quy trình sinh lời văn 3 nhịp & Bộ Hậu Kiểm Xác Định (`tools/aig/word-verifier.cjs`):** LLM chỉ viết câu lời văn 3 nhịp từ cặp số `(n1, op, n2)` + `asset_id` đã khóa; ngay sau đó bộ hậu kiểm xác định trích xuất mọi con số trong văn bản đối khớp 100% với `n1, n2`, xác nhận không lộ đáp án, kiểm tra từ khóa khớp nhãn ảnh, kiểm tra độ dài câu lệnh và trần nhấn mạnh `≤ 25%`.

#### Nhóm 4.4: Hoàn Thiện Tháp QA 5 Tầng (`fast-check` + `Stryker` + Content Linter V4)
* **Hạng mục `B4.N4.H1` — Kiểm thử theo thuộc tính (`fast-check`):** Viết `qa/p2/property-based-math-aig.test.cjs` kiểm chứng bất biến toán học, điều kiện có nhớ/mượn, nghiệm duy nhất và chống trùng nhiễu trên **500 mẫu ngẫu nhiên** cho mỗi mô hình AIG (tự động thu gọn phản ví dụ nếu lỗi).
* **Hạng mục `B4.N4.H2` — Kiểm thử đột biến (`Stryker`):** Cấu hình `stryker.config.json` (bật incremental cache để chạy < 2 phút/PR) cho 3 mô-đun tối quan trọng: `lesson-compiler.cjs`, bộ chấm máy chủ 6 cấu trúc và bộ giải toán/Rich-Text XSS — khóa mục tiêu **Mutation Score ≥ 80%**.
* **Hạng mục `B4.N4.H3` — Nâng cấp Content Linter V4 (`tools/kiem-duyet-du-lieu-bai-hoc.cjs`):** Gộp toàn bộ cổng kiểm tra: Schema 2020-12 + Biên độ CASE GDPT 2018 + Nghiệm duy nhất + Khử trùng BUGGY + Khít lưới V3.0 + Chống lặp khối + Trần nhấn mạnh 25% + Zero-Spoiler + Phân tầng chuẩn A/B/C trong `docs/QUY_TAC_RENDER_10D.md`.
* **Chốt Cổng Bước 4 (`B4.GATE`):** Nhà máy AIG sinh tự động hoàn chỉnh một bài mẫu mới trong < 30 giây, vượt qua 100% 4 tầng QA tự động và đạt Stryker Mutation Score ≥ 80%.

---

### BƯỚC 5: CHỐT CỔNG GO/NO-GO 1 & NHÂN BẢN ĐỒNG BỘ 75 BÀI TOÁN 2

#### Nhóm 5.1: Tái Biên Dịch 3 Bài Neo `B20`, `B21`, `B22` Qua Nhà Máy P2.0
* **Hạng mục `B5.N1.H1` — Chuẩn hóa file nguồn `toan_b20`, `toan_b21`, `toan_b22` theo Schema 2020-12:** Đưa cả 3 bài neo về chung một nguồn authoring chuẩn (bỏ hoàn toàn chế độ ngoại lệ legacy), đạt 0 lỗi trên cả 4 tầng QA (Schema, Math/Property, Contract 6 cấu trúc, Playwright `1366px` & `390px` + Axe WCAG AAA ≥ 7:1).
* **Hạng mục `B5.N1.H2` — Đồng bộ lên GAS & Nghiệm thu đối chiếu:** Chạy `epDongBoTatCaBaiHocTuGitHub()`, kiểm tra Tab `99_Nhat_Ky_P2` và xác nhận nộp bài chấm sao trên cả 3 bài hoàn hảo.

#### Nhóm 5.2: Thử Nghiệm Người Dùng Thực Tế & Ký Duyệt Cổng Go/No-Go 1
* **Hạng mục `B5.N2.H1` — Chạy phiên Usability Test với 5–10 học sinh lớp 2:** Tổ chức làm thử 3 bài neo trên điện thoại/tablet/laptop dưới sự giám sát của phụ huynh/giáo viên (ẩn danh dữ liệu), đo 4 chỉ số thực tế: tỷ lệ chạm nhầm kỹ thuật, thời gian hoàn thành mỗi LV, độ rõ dấu tiếng Việt của font `Andika`/`Nunito` và mức độ trẻ tự đọc hiểu đúng yêu cầu đề.
* **Hạng mục `B5.N2.H2` — Tinh chỉnh vòng cuối từ dữ liệu thực nghiệm & Ký duyệt `CỔNG GO/NO-GO 1`:** Chỉ chuyển sang sản xuất hàng loạt khi đạt đủ **6/6 tiêu chí Go/No-Go 1** và ghi chữ ký `APPROVED` vào Sổ Cái.

#### Nhóm 5.3: Nhân Bản Theo Lô 72 Bài Còn Lại (Chia 4 Lô Theo Mạch Kiến Thức)
* **Hạng mục `B5.N3.H1` — Lô 1 (Cộng/Trừ phạm vi 20 & 100 — Tập 1: B1–14, B19, B23–24, B33, B36):** Sinh tham số từ `add-sub-2digit-3digit.model.cjs` + rà soát nhanh trên bản xem trước → xuất bản bất biến.
* **Hạng mục `B5.N3.H2` — Lô 2 (Hình học & Đo lường — B15–18, B25–32, B34–35, B46–47, B55–58, B72–73):** Bật Feature Flags `D5`, `D8`, `D8A/B`; chạy pilot nhanh 5 học sinh cho lần ra mắt đầu tiên của mỗi widget mới → xuất bản bất biến.
* **Hạng mục `B5.N3.H3` — Lô 3 (Phép nhân, Phép chia bảng 2 & 5 — B37–45):** Sinh tham số từ `mul-div-2-5.model.cjs`, xác minh cấm đảo vế phép chia `:` → xuất bản bất biến.
* **Hạng mục `B5.N3.H4` — Lô 4 (Số đến 1.000, Cộng/Trừ 3 chữ số & Thống kê/Xác suất — B48–54, B59–71, B74–75):** Bật Feature Flag `D9` (biểu đồ tranh `e04Approved: true`) + ràng buộc đúng 3 nhãn xác suất `"chắc chắn / có thể / không thể"` → hoàn tất trọn bộ **75/75 bài Toán 2 KNTT**.

---

### BƯỚC 6: CHUYỂN DỊCH HẠ TẦNG CLOUD DECOUPLED CHO QUY MÔ 1.000+ BÀI *(Kích hoạt trước mốc 150–300 bài — Cổng Go/No-Go 2)*

#### Nhóm 6.1: Tách Kho Media & Tệp JSON Bài Học Sang Cloudflare R2
* **Hạng mục `B6.N1.H1` — Di chuyển kho ảnh WebP/SVG & JSON bài học bất biến lên Cloudflare R2:** Chuyển toàn bộ tài sản nặng ra khỏi kho Git (giữ kho Git < 100 MB, loại bỏ rủi ro trần 1 GB GitHub), tận dụng 10 GB lưu trữ Free và $0 phí băng thông egress, đặt `Cache-Control: public, max-age=31536000, immutable` cho các tệp gắn mã băm SHA.
* **Hạng mục `B6.N1.H2` — Cấu hình `manifest.json` động TTL ngắn:** Trỏ con trỏ bài học về các tệp bất biến trên R2, cho phép hoàn tác (rollback) bất kỳ bài học lỗi nào trong 3 giây bằng cách đổi lại mã SHA trong manifest.

#### Nhóm 6.2: Di Chuyển Ứng Dụng & CSDL Tiến Độ Sang Cloudflare Pages + D1/Workers
* **Hạng mục `B6.N2.H1` — Triển khai Web App lên Cloudflare Pages:** Tận dụng băng thông tĩnh không giới hạn và tính năng **Ephemeral Preview URL** tự động cho mỗi Pull Request để giáo viên/phụ huynh duyệt bài trực tiếp trước khi merge.
* **Hạng mục `B6.N2.H2` — Di chuyển Bộ Chấm Máy Chủ 6 Cấu Trúc & Sổ Tiến Độ sang Cloudflare Workers + D1 (Edge SQLite):** Thoát hoàn toàn trần 6 phút, 100 KB cache, 200 versions của GAS và 100 MB Google Sheets (hạn mức Free 5 triệu lượt đọc/ngày, 100.000 lượt ghi/ngày, 10 DB × 500 MB), giữ nguyên 100% hợp đồng API từ `schemas/grading-contract.schema.json`.

#### Nhóm 6.3: Công Cụ Biên Soạn Cho Giáo Viên & Hậu Kiểm Tự Động Sau Phát Hành
* **Hạng mục `B6.N3.H1` — Tích hợp Git-based CMS (Keystatic hoặc Decap CMS):** Tự sinh biểu mẫu biên soạn từ `schemas/authoring.schema.json`, giúp giáo viên hoặc cộng tác viên không biết lập trình vẫn soạn/chỉnh bài đi qua đúng 1 quy trình PR và Tháp QA 5 tầng ($0 phí tài khoản).
* **Hạng mục `B6.N3.H2` — Triển khai Nút Báo Lỗi Học Sinh & Bảng Telemetry Độ Khó:** Đặt nút *"Báo lỗi đề bài"* kín đáo trên giao diện học sinh (mô hình ASSISTments) đổ thẳng vào danh sách xử lý; thu thập tỷ lệ làm sai theo từng `question_id` để tự động gắn cờ các câu bất thường (quá khó hoặc diễn đạt gây hiểu nhầm).
* **Chốt Cổng Bước 6 (`B6.GATE` — Cổng Go/No-Go 2):** Hoàn tất chuyển dịch Cloud, CMS hoạt động, Telemetry và Stryker ≥ 80% ổn định — sẵn sàng mở rộng không giới hạn sang Toán 1–5, Tiếng Việt và các bộ sách khác (*Chân trời sáng tạo*, *Cánh Diều*) chỉ bằng cách thêm bảng ánh xạ CASE mới.

---

## PHẦN V. MA TRẬN CỔNG KIỂM SOÁT GO/NO-GO

| Cổng kiểm soát | Mốc áp dụng | 6 Tiêu chí nghiệm thu định lượng bắt buộc |
| :--- | :--- | :--- |
| **Cổng Go/No-Go 1** | Kết thúc Bước 5.2 *(trước khi nhân bản 72 bài Toán 2)* | (1) 100% 10D có JSON Schema 2020-12 + Contract Test xanh; (2) Hoàn tất Mốc P2.0 mở khóa hash, 0 rò đáp án P0; (3) Playwright Docker Linux (`1366px` & `390px`) đạt 0 tràn/đè/lặp + Axe 0 lỗi AA + tương phản ≥ 7:1; (4) Có CASE 75 bài + AIG sinh tham số & BUGGY dedup chạy thật; (5) URL bài học ghim Commit SHA bất biến, `kho_lo_trinh_v1` < 25 KB; (6) Hoàn tất pilot 5–10 học sinh lớp 2. |
| **Cổng Go/No-Go 2** | Kết thúc Bước 6 *(trước khi vượt 150–300 → 1.000+ bài)* | (1) Media & JSON bất biến chạy trên Cloudflare R2 ($0 egress); (2) Web App trên Cloudflare Pages có Preview URL cho từng PR; (3) Server Grader & tiến độ chạy trên Cloudflare Workers + D1; (4) Git-based CMS sinh form từ JSON Schema hoạt động; (5) Nút báo lỗi học sinh + Telemetry tỷ lệ đúng/sai hoạt động; (6) Stryker Mutation Score duy trì ≥ 80%. |