# QUY TẮC KHÓA CỨNG XÂY DỰNG CƠ SỞ DỮ LIỆU BÀI HỌC — TOÁN LỚP 2 (V1.0)

> **Trạng thái:** BẮT BUỘC TUÂN THỦ (HARD LOCK)  
> **Áp dụng cho:** Toàn bộ AI Agent, script sinh/chuẩn hóa dữ liệu và lập trình viên làm việc trên repo `F:/Projects/new-lop-2` & `F:/Projects/new-lop-2-data`.  
> **Cổng kiểm duyệt thực thi:** `tools/kiem-duyet-du-lieu-bai-hoc.cjs`

---

## CHƯƠNG 1. QUY ĐỊNH BẮT BUỘC ĐỌC – CẬP NHẬT – THỰC THI (SOP TRÊN VS CODE)

1. **Bắt buộc đọc trước khi làm (Read-First Lock):**
   - Trước khi tạo mới, biên soạn, biến thể hoặc chỉnh sửa bất kỳ bài học nào (`toan_bXX.json`), người thực hiện / AI **BẮT BUỘC** đọc đủ 3 tài liệu gốc trong dự án:
     1. `QUY_TAC_LAM_VIEC_LOP2.md`
     2. `QUY_TAC_KHOA_DU_LIEU_BAI_HOC_LOP2.md` (file này)
     3. `QUY_DINH_HINH_ANH_VA_12_DANG_BAI.md`
2. **Bắt buộc kiểm duyệt bằng code trước khi lưu lên `data-lessons` (Hard Gate Lock):**
   - Mọi file dữ liệu bài học trước khi copy sang `F:/Projects/new-lop-2-data/data/lessons/` và push lên GitHub **BẮT BUỘC** chạy qua:
     ```bash
     node tools/kiem-duyet-du-lieu-bai-hoc.cjs <duong-dan-file-json> --ops=+ --max=100
     ```
     *(hoặc chạy Task **"Kiểm duyệt dữ liệu bài học (Hard Gate)"** ngay trong VS Code).*
   - Điều kiện thông qua: **`CRITICAL = 0`** và **`MAJOR = 0`** (trừ ngoại lệ được chủ dự án duyệt tường minh bằng văn bản).
3. **Bắt buộc cập nhật ngược khi phát hiện lỗi mới (Self-Updating Lock):**
   - Mỗi khi kiểm tra thực tế trên web phát hiện lỗi mới (lệch hình, sai dạng bài, sai phân tầng, lỗi chấm điểm...), **KHÔNG CHỈ SỬA BÀI ĐÓ**, mà phải:
     1. Ghi bổ sung điều luật chống lặp lại vào **Chương 8 (Nhật ký cập nhật quy tắc)** của file này.
     2. Viết thêm hàm kiểm tra tương ứng vào `tools/kiem-duyet-du-lieu-bai-hoc.cjs`.
4. **Cấm thao tác thủ công ngoài luồng GitHub -> GAS:**
   - Tuyệt đối không yêu cầu copy-paste tay lên Google Sheets hay GAS Editor. Mọi dữ liệu sau khi qua Hard Gate đều đẩy lên nhánh `data-lessons`, cập nhật `manifest.json` với `version` mới để GAS đồng bộ qua `dongBoBaiHocTuGitHub()`.

---

## CHƯƠNG 2. KHÓA PHẠM VI SƯ PHẠM & MÔ HÌNH BÀI HỌC (PEDAGOGICAL LOCK)

1. **Bám sát SGK & SBT "Kết nối tri thức với cuộc sống" (Toán 2):**
   - Mỗi bài học (`toan_bXX`) phải khai báo rõ phạm vi khóa trước khi biên soạn:
     - **Phép toán cho phép (`allowed_ops`):** Ví dụ bài luyện tập phép cộng có nhớ trong phạm vi 100 thì `allowed_ops = ["+"]`. **CẤM TUYỆT ĐỐI** tự ý thêm phép trừ `-`, nhân `×`, chia `:` vào bài chỉ dạy phép cộng.
     - **Miền giá trị (`min_val`, `max_val`):** Kết quả và số hạng không vượt quá giới hạn bài học (ví dụ: `0 <= n1, n2, answer <= 100`).
     - **Tính chất kỹ năng:** Nếu bài luyện cộng có nhớ qua chục, giữ đúng tính chất có nhớ (`(n1 % 10) + (n2 % 10) >= 10`) cho các câu trọng tâm.
2. **Xác minh toán học bằng máy (Zero-LLM-Math Lock):**
   - Không bao giờ tin phép tính nhẩm do AI tự gõ ra. Mọi giá trị `n1`, `op`, `n2`, `answer` bắt buộc được kiểm chứng bằng công thức số học trong code (`n1 + n2 === answer` hoặc `n1 - n2 === answer`).

---

## CHƯƠNG 3. KHÓA BIẾN THỂ BẰNG AI CÓ RÀNG BUỘC (CONSTRAINED AI VARIATION)

Mục tiêu: Giữ đúng kiến thức SGK/SBT nhưng đổi số liệu/ngữ cảnh tương đương để học sinh đã làm sách giấy không bị nhàm chán khi học trên app.

1. **Những yếu tố ĐƯỢC PHÉP biến thể:**
   - **Số liệu tương đương:** Đổi cặp số trong cùng tính chất sư phạm (VD: `45 + 6 = 51` đổi thành `47 + 5 = 52` — cùng dạng 2 chữ số + 1 chữ số có nhớ, tổng ≤ 100).
   - **Tên nhân vật & bối cảnh đồ vật/con vật:** Được phép đổi sang bối cảnh gần gũi **ưu tiên trùng khớp 100% với đối tượng đã có ảnh thật trong kho 288 WebP hoặc 46 Fluent SVG** (VD: thay "chuột túi" không có ảnh trong kho bằng "thỏ" `KL_SH05_003` hoặc "ếch" `KL_SH05_010`, hoặc vẽ SVG chuẩn riêng).
2. **Những yếu tố CẤM TUYỆT ĐỐI khi biến thể:**
   - Cấm đổi bản chất phép toán hoặc thêm bước tính làm sai cấp độ (`LV1` không được biến thành bài nhiều bước như `LV3`).
   - Cấm đổi số ở `prompt` mà quên đồng bộ lại `n1`, `n2`, `answer`, `summary`, `unit`, `tts`.
   - Cấm làm biến dạng các bài gắn chặt với quy luật/sơ đồ/bảng số nếu chưa tính kiểm chứng lại toàn bộ chuỗi quan hệ.
3. **Ghi nhận nguồn gốc trong `metadata_json`:**
   - Mỗi câu biến thể phải ghi rõ trong `metadata_json`:
     `{"source_ref": "SGK_T80_B1", "variation_mode": "CONTROLLED_NUMBER_SWAP" | "CONTROLLED_CONTEXT_SWAP" | "EXACT_BOOK"}`.

---

## CHƯƠNG 4. KHÓA PHÂN TẦNG LV1 – LV2 – LV3 & CHỐNG TRÙNG LẶP

1. **Chuẩn hóa mã cấp độ:**
   - Cột `level` BẮT BUỘC chỉ nhận 3 giá trị: `LV1`, `LV2`, `LV3`.
   - **CẤM** để nhãn thô `NB`, `TH`, `VD` lọt vào file JSON đẩy lên `data-lessons` (vì `DongBoGitHub.gs` sẽ dồn sai vào `LV1`).
   - Cột `section_id` theo định dạng thống nhất: `<lesson_id>_<lv1|lv2|lv3>_<ten_nhom>`.
2. **Định mức số lượng tối ưu (Chọn lọc bài đặc điểm — không dàn trải):**
   - Tổng khuyến nghị mỗi bài học: **18 – 24 câu** (tối đa không quá 26 câu trừ bài ôn tập học kỳ).
   - **`LV1` (Học kiến thức – nền tảng):** **6 – 8 câu** (chủ yếu `vertical`, `mental`, `missing_digit`; phủ đủ các mẫu tính tiêu biểu của bài, không lặp cặp phép tính giống nhau).
   - **`LV2` (Luyện tập – thực hành):** **7 – 10 câu** (chủ yếu `word_problem` 1 bước, tìm nhiều hơn/ít hơn, tổng/hiệu quen thuộc; đa dạng ngữ cảnh).
   - **`LV3` (Vận dụng nâng cao):** **5 – 8 câu** (so sánh nhiều đại lượng, suy luận 2 bước, tìm quy luật, bài thực tế nhiều dữ kiện).
   - **Khóa cân đối:** Tỷ lệ `LV3 / LV2` phải **>= 0.50** (tránh cảnh `LV2` phình 19 câu còn `LV3` chỉ có 4–5 câu).
3. **Khóa chống trùng lặp khuôn mẫu:**
   - Không có 2 câu trùng bộ `(n1, op, n2)` trong cùng một bài học.
   - Trong cùng một cấp độ (`LV2`), không xếp quá **2 câu có cùng bối cảnh hoặc cùng mô-típ câu hỏi** (VD: không giữ cả 2 bài "xách 2 thùng nước 28 l" và "xách 2 thùng nước 27 l" sát nhau).

---

## CHƯƠNG 5. KHÓA 12 BỘ DỰNG HÌNH (D1–D10, D8A, D8B) & LOẠI CÂU CHẤM ĐIỂM

1. **Loại câu (`type`) hợp lệ cho `KhoBaiHoc.gs`:**
   - Chỉ sử dụng 4 loại đã có bộ chấm chuẩn: `vertical`, `mental`, `word_problem`, `missing_digit`.
   - **CẤM** xuất `multiple_choice` nếu câu đó chưa có `public_variant_json` và chứng nhận renderer được duyệt.
2. **12 Route Renderer chuẩn:** `D1, D2, D3, D4, D5, D6, D7, D8, D8A, D8B, D9, D10`.
   - `D5` (Tangram/Hình học) và `D9` (Biểu đồ tranh) chỉ được kích hoạt tự động khi có `e04Approved === true`.
   - `D10` là nền tảng bài toán có lời văn (`word_problem`).
3. **Khóa khớp giao diện nhập liệu với câu lệnh đề bài (UX Contract Lock):**
   - **CẤM** để đề bài yêu cầu hành động tương tác mà khung làm bài không hỗ trợ!
   - Ví dụ thực tế đã mắc lỗi: Đề bài ghi *"Tô màu vàng con đường dài nhất..."* nhưng `type = word_problem` lại hiển thị khung **BÀI GIẢI** (Phép tính + Đáp số).
   - **Cách xử lý bắt buộc:** Nếu bài gốc là tô màu / nối / khoanh tròn mà chưa kích hoạt renderer tương tác tương ứng, phải chuyển đề bài sang câu hỏi tính toán/so sánh khớp 100% khung nhập liệu (VD: *"Tính độ dài đường bay dài nhất..."* kèm phép tính + đáp số rõ ràng, bỏ chữ *"Tô màu..."* gây hiểu nhầm).

---

## CHƯƠNG 6. HIẾN PHÁP HÌNH ẢNH — CHỐNG RỖNG HÌNH & CHỐNG LỆCH NGỮ CẢNH

1. **Phân quyền 3 kho ảnh chính thức:**
   - **Kho 288 WebP (`59_Visual_Public_Assets.html`, mã `KL_SH*`, `KL_M*`):**
     - Chỉ được dùng ID **tồn tại chính xác** trong `catalog` của `59_Visual_Public_Assets.html`.
     - Chỉ dùng cho `visual_intent = "DECORATIVE"`. **CẤM** dùng cho `EXACT_COUNT` (quy định `OBJECT_ONLY_NO_COUNT_ASSUMPTION`).
   - **Kho 46 Fluent SVG (`85_Fluent_Asset_46.html`, mã `FLUENT:*`):** Dùng cho `DECORATIVE` hoặc `EXACT_COUNT` (1–50).
   - **Kho 30 Nhân vật (`87_Characters_Drive_30.html`, mã `KL2_*`):** Tuyệt đối chỉ `DECORATIVE`.
2. **4 ĐIỀU CẤM TUYỆT ĐỐI VỀ HÌNH ẢNH:**
   - **Cấm 1 — Cấm SVG giữ chỗ giả (Placeholder SVG):** Tuyệt đối không sinh khung hình vuông có 2 vòng tròn vàng–xanh hay hình trang trí vô nghĩa vào cột `svg`.
   - **Cấm 2 — Cấm gán `asset_id` lệch ngữ cảnh:** `label` của ảnh trong kho 288 WebP phải khớp trực tiếp với đối tượng xuất hiện trong đề bài (VD: cấm gán `KL_SH05_009` "ong mật" cho bài "xe cứu hỏa" hoặc "mực nước trong bể").
   - **Cấm 3 — Cấm để rỗng ảnh ở `word_problem`:** Mọi câu `word_problem` bắt buộc có **hoặc** `asset_id` hợp lệ khớp ngữ cảnh, **hoặc** `svg` minh họa sát nội dung bài toán (như sơ đồ 3 con đường, 2 bể nước có vạch chia).
   - **Cấm 4 — Cấm rơi vào fallback sai nghĩa (như chuột túi -> quả táo):** Nếu đối tượng trong sách (VD: chuột túi, cao bồi, bể nước) chưa có ảnh trong kho 288 WebP, bắt buộc chọn 1 trong 2 hướng:
     - *Hướng A (Ưu tiên):* Biến thể ngữ cảnh câu đó sang đối tượng có sẵn ảnh đẹp trong kho 288 WebP (VD: thỏ, ếch, gà mái, vịt, mèo, chó, cá vàng, gấu bông, chuối, đu đủ, cân hai đĩa, bát bi...).
     - *Hướng B:* Vẽ `svg` minh họa chuyên biệt rõ ràng theo đúng ngữ cảnh đề bài (không lộ đáp án, qua bộ lọc an toàn thẻ/thuộc tính SVG của `19_KhongGianHocToan.html`).

---

## CHƯƠNG 7. KHÓA CHỐNG LỘ ĐÁP ÁN & AN TOÀN MÃ NGUỒN (ZERO-LEAK & XSS LOCK)

1. **Chống lộ lời giải trước khi nộp bài:**
   - Cấm tuyệt đối chuỗi phép tính kèm đáp án (`n1 + n2 = answer`, `= <answer>`) xuất hiện trong `prompt`, `summary`, `solution_prompt`, `tts`, `svg`.
   - `summary` của `word_problem` chỉ tóm tắt dữ kiện bằng dấu `|` (VD: `Con bê: 47 kg | Con nghé nặng hơn: 18 kg | Con nghé: ... kg?`), không ghi lời giải.
   - `solution_prompt` chỉ ghi lời dẫn ngắn (VD: `Con nghé cân nặng số ki-lô-gam là:` hoặc `Em viết phép tính và đáp số:`).
2. **An toàn XSS & cấu trúc SVG:**
   - Cấm `<script`, `javascript:`, `onerror=`, `onload=`, `url(`, `data:` trong mọi trường văn bản và `svg`.
   - SVG chỉ dùng các thẻ được `19_KhongGianHocToan.html` cho phép: `circle, rect, polygon, path, text, ellipse, line, polyline`.

---

## CHƯƠNG 8. NHẬT KÝ CẬP NHẬT QUY TẮC (LEARNING LOG)

| Phiên bản | Ngày | Lỗi thực tế đã gặp | Khóa mới đã thêm vào Hiến pháp & Validator |
| :--- | :--- | :--- | :--- |
| V1.0 | 2026-12-01 | Bài 21 bị rỗng hình, chuột túi rơi về quả táo, xe cứu hỏa/mực nước gán nhầm ong mật, đề "Tô màu" ghép vào khung "Bài giải", `LV2` phình 19 câu trùng lặp còn `LV3` chỉ 5 câu, SVG giả 2 vòng tròn đè ảnh thật. | Thiết lập toàn bộ Chương 1–7 và script Hard Gate `tools/kiem-duyet-du-lieu-bai-hoc.cjs`. |
| V1.1 | 2026-12-01 | Hàm khớp nhãn ảnh V1.0 bị khớp nhầm chuỗi con (`ong` nằm trong chữ `trong` của bài xe cứu hỏa/mực nước). | Nâng cấp `kiem-duyet-du-lieu-bai-hoc.cjs` dùng ranh giới nguyên từ tiếng Việt `hasWholeWord()` với Unicode `\p{L}\p{N}`. |
| V1.2 | 2026-12-01 | Bài 21 bị thiếu đa dạng màu sắc (`amber` thay vì 6 màu chuẩn B20), tiêu đề lặp `"Bài 1 trang 80"`, `LV1` bị tách lẻ, `LV3` nặng lời văn, `DongBoGitHub.gs` không tự tạo cột `asset_id` khiến rơi về gà/bánh quy, khung hình SVG nhỏ khó đọc. | Nâng cấp Hard Gate V1.2 khóa 6 màu B20, tiêu đề chuẩn, `LV3 >= 50%` bài tính, vét cạn 1 nghiệm `missing_digit`; nâng cấp `DongBoGitHub.gs` tự tạo cột + `LockService` + Batch I/O; phóng to khung ảnh `43_CSS` lên `176x136px`. |
| V1.3 | 2026-12-01 | Lộ mã `section_id` ở tiêu đề nhóm B020/B21, tóm tắt chưa in đậm từ khóa/số liệu, bài lời văn gom chung 1 khung tổng, LV3 B021 dùng nhầm `word_problem` thay vì D3 (nối) & D4 (trắc nghiệm). | Bắt buộc `section_title` tiếng Việt rõ ràng; tách mỗi bài lời văn thành 1 `section_id` độc lập; tô đậm dữ kiện `**...**` an toàn; chuyển bài so sánh/chọn/nối ở LV3 sang D3 (`matching`) & D4 (`choice`) có chấm điểm thật. |
| V2.0 | 2026-12-02 | Bài 22 ép 20 câu tính nhẩm vào `word_problem` làm hiện khung `BÀI GIẢI` + ô ảnh trắng, thiếu đặt tính dọc phép trừ, dùng `\n` thay vì `|` trong `summary`, dùng inline SVG thay vì kho 288 `asset_id`, và chưa khai thác `D6`/`D7`. | Bổ sung Chương 9: Kiến trúc Đa phép tính (`+`, `-`, `×`, `:`) 1–3 chữ số (`missing_digit` đặt tính dọc + `D1` đa toán tử); Mở rộng 8 biến thể trên lõi `D1`–`D10` (`D7` so sánh biểu thức, `D6` sắp xếp/phân loại, tìm thành phần chưa biết); Khóa định mức cân đối `<= 35%` mỗi dạng; Bắt buộc chuỗi ưu tiên ảnh 3 tầng (Kho 288 WebP/46 Fluent -> Thư viện SVG -> Tự vẽ) và `summary` dùng dấu `|`. |
NaN