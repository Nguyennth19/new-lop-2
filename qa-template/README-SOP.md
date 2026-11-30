# KHUÔN MẪU CHUẨN HÓA & HARD QA/QC DỮ LIỆU BÀI HỌC TOÁN 2 (KIDLEARN)

## 1. Kiến trúc nguồn dữ liệu (Single Source of Truth)
- **Nguồn chính vận hành:** Google Sheets (tab `04_Cau_hoi` và các tab cấu hình `01_Bai_hoc`, `02_Cap_do`, `03_Nhom_bai`, `06_Anh_xa_Cau_hoi`).
- **Tài liệu bên thứ 3 (`du-lieu/bai-hoc/toan/v1`, `v2`):** Chỉ dùng làm khung tham chiếu quản trị/schema, KHÔNG dùng trực tiếp làm dữ liệu học sinh khi còn trạng thái `NO_GO` / `ENVELOPE_BUILT_RENDER_SKIPPED`.
- **Lớp trình bày (`23_ChonCauHoiToan.html`):** Giữ toàn bộ ngân hàng câu hỏi sạch trên Google Sheets (ví dụ 51 câu) và dùng `CAU_HINH_SO_CAU_TOAN` để lọc tỷ lệ hiển thị vừa sức học sinh (ví dụ `19 / 4 / 14`).

## 2. Bộ quy tắc chuẩn hóa bắt buộc (áp dụng trước khi Import Sheet)
1. **Schema 21 cột chuẩn (`04_Cau_hoi`):**
   `question_id, lesson_id, level, section_id, order, label, type, prompt, n1, op, n2, answer, unit, group, theme, summary, solution_prompt, tts, svg, puzzle_json, metadata_json`
2. **Định danh & Thứ tự (`question_id`, `section_id`, `order`, `label`):**
   - Không trùng `question_id`.
   - `order` đánh số liên tục `1..N` trong từng `section_id`.
   - Nhãn `label` đồng nhất (`a)`, `b)`, `c)`...) khớp thứ tự hiển thị.
3. **Phân tầng độ khó (`level`):**
   - `LV1`: Nhận biết & phép tính cơ bản (tính nhẩm, đặt tính rồi tính thuần túy).
   - `LV2`: Vận dụng & toán có lời văn (`word_problem`).
   - `LV3`: Vận dụng nâng cao (`missing_digit`, điền chữ số ẩn, bài toán suy luận).
4. **Ngôn ngữ, Dấu câu & Đơn vị đo:**
   - Không có khoảng trắng thừa trước dấu câu (` ?`, ` .`, ` ,`, ` :`).
   - Thống nhất đơn vị viết tắt chuẩn SGK: `kg`, `cm`, `dm`, `m`, `l`, `giờ`, `phút`...
   - Với toán có lời văn, `unit` ghi rõ đơn vị kèm đối tượng nếu cần (ví dụ: `kg táo`, `cm`) để giao diện tự bọc ngoặc `(kg táo)`, `(cm)` ở dòng phép tính.
5. **Nhóm dạng bài (`group`):**
   - Tách bạch rõ từng kỹ thuật tính/dạng toán; không gộp nhầm bài không cùng tính chất (ví dụ tách riêng phép tính áp dụng giao hoán với phép tính cộng thẳng).
6. **Quy tắc riêng cho `missing_digit` (Điền chữ số ẩn):**
   - Mọi câu `missing_digit` BẮT BUỘC có **đúng 1 bộ nghiệm duy nhất** thỏa mãn phép tính và các ràng buộc chữ số (`0..9`, chữ số hàng chục `1..9`).
   - Nếu phát hiện câu đa nghiệm (nhiều đáp án đều đúng): áp dụng **Cách A** — khóa cố định thêm 1 chữ số trong `puzzle_json` để đưa về nghiệm duy nhất, đồng thời ghi chú vết xử lý vào `metadata_json`.

## 3. Quy trình 4 bước cho mỗi bài mới (`B21`, `B22`...)
- **Bước 1 — Audit & Làm sạch:** Chạy `node qa-template/audit-lesson-template.mjs <duong-dan-file.json>` để phát hiện toàn bộ lỗi hình thức, phân tầng và đa nghiệm `missing_digit`. Xuất file sạch `*-final-standardized.csv` và `.json`.
- **Bước 2 — Đồng bộ Google Sheets:** Import `*-final-standardized.csv` vào tab `04_Cau_hoi` (chế độ *Replace current sheet*, phân tách *Comma*) và cập nhật cấu hình nếu có thêm `section_id`/`group` mới.
- **Bước 3 — Xóa cache Server & Trình duyệt:** Mở Apps Script Editor → chạy hàm làm mới cache bài học (tương tự `lamMoiBoNhoToan20_()`), sau đó bấm `Ctrl+Shift+R` trên Web App.
- **Bước 4 — Kiểm thử & Lưu thành tích:**
  - Mở khóa tạm `CAU_HINH_SO_CAU_TOAN.<lesson_id> = {}` trên Console trình duyệt để rà soát hiển thị 100% ngân hàng câu hỏi (`LV1`, `LV2`, `LV3`).
  - F5 lại về cấu hình lọc mặc định (`CAU_HINH_SO_CAU_TOAN`) và bấm **Nộp & chấm bài** để xác nhận lưu thành tích không báo lỗi thiếu dữ liệu.