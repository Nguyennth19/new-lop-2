# BỘ QUY TẮC RENDER 10D, ĐỊNH MỨC BÀI HỌC & 6 CẤU TRÚC ĐÁP ÁN GỐC (P2.1)

Tài liệu này khóa chặt hợp đồng giữa **Dữ liệu bài học (30 cột `A:AD`)**, **Lớp hiển thị 10D (`D1`–`D10`)**, **Định mức tải sư phạm** và **Bộ chấm máy chủ 6 Cấu trúc Đáp án Gốc (`TienDoHocTap.gs`)** cho toàn bộ lộ trình 75 bài Toán lớp 2 (*Kết nối tri thức với cuộc sống*).

---

## 1. Bảng Ánh Xạ 10D Hiển Thị ↔ 6 Cấu Trúc Đáp Án Máy Chủ

| Mã D | Nhóm dạng bài & Biến thể sư phạm | `type` trên Sheet | Cấu trúc đáp án gốc (Server) | Định dạng `answer` chuẩn trên Sheet | Giới hạn bố cục (Mobile & Desktop) |
| :-: | :--- | :--- | :--- | :--- | :--- |
| **D1** | Tính nhẩm, tìm thành phần chưa biết, số liền trước/sau | `mental` | `EXACT_VALUE` | Số nguyên hoặc chuỗi chuẩn (`"37"`) | Tối đa 6 câu/nhóm; **không gắn nút nghe TTS** trên câu tính nhẩm thuần |
| **D1+** | Dãy số quy luật, bảng vào–ra nhiều ô trống | `missing_digit` | `SLOT_MAP` | Chấm qua `puzzle_json` (`{ "ans": "..." }`) | Tối đa 5 ô trống/câu |
| **D2** | Đặt tính dọc cộng (2–3 chữ số có nhớ) | `vertical` | `SLOT_MAP` | Số kết quả (`"62"`, `"514"`) + `n1, op="+", n2` | Bắt buộc có ô nhớ `carry` (`0`/`1`) |
| **D2-** | Đặt tính dọc trừ có nhớ & tìm chữ số bị giấu (`+ / -`) | `missing_digit` | `SLOT_MAP` | Chấm qua `puzzle_json` (với `op` hiển thị động qua `83_Visual_Orchestrator.html`) | Không dùng `type="vertical"` với dấu `-` để bảo toàn `41_HienThiCauHoiToan.html` khóa hash |
| **D3** | Nối cặp kết quả, cân bằng hai vế biểu thức, ghép hình–số | `matching` | `PAIR_MAP` | `L1:R1,L2:R2,L3:R3` (máy chủ tự sắp khóa) | 3–4 cặp/câu; nhãn ngắn <= 28 ký tự |
| **D4** | Trắc nghiệm 1/nhiều đáp án, chọn dấu phép tính, xác suất trực quan | `choice` | `CHOICE_SET` | `A` hoặc `A,C` (máy chủ tự sắp ID) | 2–3 phương án/câu; không ghi spoiler trong `public_variant_json` |
| **D5** | Hình phẳng & hình khối (điểm, đoạn thẳng, đường gấp khúc, tứ giác, hình trụ, khối cầu) | `geometry` | `CHOICE_SET` hoặc `PAIR_MAP` | Danh sách ID hình đúng hoặc ánh xạ vị trí | Yêu cầu `e04Approved: true` trong `visual_renderer_policy_json` |
| **D6** | Kéo thả sắp xếp thứ tự (tăng/giảm) hoặc phân loại nhóm | `drag_sort` | `SEQUENCE_BUCKET` | Thứ tự: `i2,i1,i3` (giữ đúng thứ tự) · Phân nhóm: `nhom1:i1+i3,nhom2:i2` | 3–5 thẻ kéo/câu; 2–3 rổ phân loại tối đa |
| **D7** | So sánh số / so sánh biểu thức (`<`, `>`, `=`) | `comparison` | `ROW_MAP` | 1 dòng: `<` · Nhiều dòng: `r1:<,r2:=` | Tối đa 4 dòng so sánh/thẻ |
| **D8** | Thước đo `cm/dm/m`, xem đồng hồ, ngày–giờ, tiền Việt Nam | `measurement` | `EXACT_VALUE` hoặc `ROW_MAP` | Số đo (`"14"`) hoặc giờ chuẩn `HH:MM` (`"8:30"`) | Đồng hồ chuẩn hóa `H:MM`; đơn vị ghi tách ở cột `unit` |
| **D8A/B** | Khối lượng (`kg`, cân đĩa) & Dung tích (`lít`, ca đong) | `weight` / `capacity` | `EXACT_VALUE` hoặc `ROW_MAP` | Giá trị số đo hoặc `r1:5,r2:3` | Đơn vị rõ ràng (`kg`, `l`), không trộn 2 đơn vị trong 1 ô nhập |
| **D9** | Thu thập, phân loại, kiểm đếm & Biểu đồ tranh | `pictograph` | `ROW_MAP` hoặc `EXACT_VALUE` | `q1:4,q2:7` hoặc giá trị số đếm | Yêu cầu `e04Approved: true`; tối đa 4 hàng biểu đồ trên màn hình mobile |
| **D10** | Toán lời văn 1–2 bước cho đủ 4 phép tính (`+ - × :`) | `word_problem` | `EQUATION_ANSWER` | `n1, op, n2, answer, unit` + tóm tắt phân cách dấu `\|` | Phép `+`/`×` chấp nhận đổi chỗ `n1, n2`; phép `-`/`:` **bắt buộc đúng thứ tự**; chuẩn hóa `× -> *`, `÷ -> /` |

---

## 2. Quy Tắc Hình Ảnh 3 Tầng, Zero-Leak & Ranh Giới CSS

1. **Ưu tiên 3 tầng hình ảnh:**
   * **Tầng 1 (Bắt buộc ưu tiên):** 288 ảnh WebP kho `KL_SH*` / `KL_M*` và 46 biểu tượng `FLUENT:*` khai báo qua `asset_id` + `visual_intent`.
   * **Tầng 2 (Toán học thuần):** SVG sinh bởi `tools/svg-asset-engine.cjs` cho thước kẻ, đồng hồ, cân, hình học, biểu đồ tranh.
   * **Tầng 3 (Tuyệt đối cấm):** Không dùng SVG tròn/vuông giữ chỗ (placeholder). Không gắn ảnh minh họa thừa vào câu tính nhẩm thuần (`D1`) và đặt tính dọc (`D2`).
2. **Chống lộ đáp án (Zero-Leak Public Variant):** `public_variant_json` tuyệt đối không chứa bất kỳ khóa đáp án nào bị `KhoBaiHoc.gs` chặn (`answer`, `answerKey`, `correct`, `solution`, `expectedResult`...).
3. **Định dạng Toán lời văn (`D10`):** Cột `summary` bắt buộc phân cách dòng bằng dấu `|` (khớp `ml-word-summary-line`).
4. **Ranh giới tinh chỉnh CSS & DOM:** Không sửa 21 file khóa hash CI; mọi biến giao diện (Design Tokens) đặt tập trung tại `82_CSS_OrchestratorModules.html` và hành vi hiển thị bổ sung đặt tại `83_Visual_Orchestrator.html`.

---

## 3. Quy Chế Định Mức Bài Học & Nhịp Sư Phạm (Lesson Budget Spec)

Áp dụng đồng nhất cho 3 bài mốc neo (`B20, B21, B22`) và toàn bộ 72 bài tiếp theo (tổng mục tiêu **22–28 câu/bài**):

| Cấp độ | Vai trò sư phạm | Số nhóm bài (Section) | Số câu con mục tiêu | Trần cứng QA |
| :--- | :--- | :---: | :---: | :---: |
| **LV1** | Học kiến thức nền | 2–3 nhóm | **8–10 câu** | Tối đa 12 câu |
| **LV2** | Luyện tập đa dạng | 2–3 nhóm | **8–10 câu** | Tối đa 12 câu |
| **LV3** | Vận dụng nâng cao | 2–3 nhóm | **6–8 câu** | Tối đa 12 câu |

* **Nguyên tắc đồng nhất số liệu (100% Displayed = 100% Stored):** Mọi bài mới xuất bản đều hiển thị đủ 100% câu lưu trên `04_Cau_hoi` (không dùng cơ chế cắt ẩn làm lệch số câu giữa Lộ trình và Phòng học). Riêng `toan_b20` tuân thủ 4 dạng gốc và 8 `section_id` khóa hash của `ThanhTichMayChu.gs`.
* **Nhịp sư phạm chuẩn trong từng LV:** Khởi động nhẹ (`D1` / `D4`) → Trọng tâm kỹ năng (`D2` hoặc dạng chính của bài) → Tương tác vận dụng (`D3` / `D6` / `D7` / `D5` / `D8` / `D9`) → Chốt bằng Toán lời văn (`D10`).
* **Quy đổi trọng số câu tương tác:** 1 câu `D3` (3–4 cặp) hoặc `D7` (3 dòng so sánh) tương đương sức làm của 3–4 câu tính nhẩm `D1`, nên mỗi nhóm tương tác chỉ bố trí 1–2 câu lớn để giữ thời lượng mỗi LV gọn trong 5–10 phút.

---

## 4. Quy Chuẩn Ngôn Ngữ Học Sinh (UI Copy Guard) & Chống Lặp Đề Bài

* **Chặn tuyệt đối ngôn ngữ kỹ thuật/nguồn in ra màn hình học sinh:** Cấm các chuỗi `Google Sheets`, `chưa chấm`, `mô phỏng`, `(SGK)`, `(VBT)`, `[SGK]`, `[VBT]`, `Chờ cập nhật tên bài` trong giao diện và dữ liệu câu hỏi đã xuất bản.
* **Chống lặp đề bài (Duplicate Prompt Gate):**
  * Vỏ thẻ (`.ml-structured-prompt`) hiển thị đề bài chính của câu.
  * Với `D4` (`choice`), `choice_prompt` bên trong chỉ dùng lời nhắc ngắn (ví dụ: `"Chọn đáp án đúng:"`), **cấm lặp nguyên văn đề bài chính**.
  * Không lặp nguyên câu hai lần liên tiếp trong cùng trường `prompt`.

---

## 5. Tiêu Chuẩn Nghiệm Thu Mốc Neo Vàng (Desktop 1366px & Mobile 390px)

Một bài học đạt chuẩn Mốc Neo Vàng khi thỏa mãn đồng thời 4 điều kiện:
1. **Không tràn ngang, không vỡ nút chạm** ở cả khung Desktop 1366px và Mobile 390px (nút chạm >= 44px, cỡ chữ phép tính >= 18px).
2. **Không lặp đề bài 2 lần** và **0 chuỗi kỹ thuật** rò ra màn hình học sinh.
3. **Số câu và `%` tiến độ khớp 100%** giữa Lộ trình ↔ Phòng học ↔ Sổ `90_Lan_lam_bai` / `91_So_sao`.
4. **Đạt PASS 100%** toàn bộ 5 cổng kiểm duyệt của `npm run audit` và 6 cổng của `tools/xuat-ban-bai-hoc.cjs`.

---

## 7. Quy Chuẩn 2 Cấp Độ Hình Ảnh (Visual Tiering) & Đồng Nhất Hiển Thị (Đợt B-Final)

1. **Tách rạch ròi 2 cấp độ hình ảnh (Visual Tiering):**
   * **Cấp độ 1 — Ảnh minh họa ngữ cảnh (`DECORATIVE` / `ml-visual-deco`):** Ảnh kho 288 WebP minh họa cho bài toán lời văn giữ khung gọn `96×84px` bên trái đề bài để không chiếm chiều dọc trang.
   * **Cấp độ 2 — Hình toán học mang dữ liệu (`DATA_VISUAL` / `ml-visual-data`):** Sơ đồ đường đi, sơ đồ mực nước, hình học (`D5`), thước/đồng hồ (`D8`), cân/ca đong (`D8A/B`) và biểu đồ tranh (`D9`) bắt buộc hiển thị **rộng 100% khung thẻ (cao 170–260px) đặt phía trên đề bài** để học sinh đọc rõ từng con số và chi tiết.
2. **Đồng nhất số phương án trắc nghiệm (`D4`):** Mặc định chuẩn toàn hệ thống là **3 phương án** dàn 1 hàng; trường hợp bắt buộc 4 phương án tự động khóa lưới **`2×2`** (`ml-choice-4`), cấm nhảy dòng lẻ `3+1`.
3. **Đồng nhất 1 màu mực toán học & 1 mẫu khung TÓM TẮT:** Toàn bộ chữ số và dấu phép tính (`+ - × : =`) dùng duy nhất màu mực xanh than đậm (`#1b2a41`); khung `TÓM TẮT` dùng nền sáng dịu, thanh nhấn trái theo màu trạm và chỉ in đậm số liệu (không tô nền vàng chồng nền vàng).
4. **Quy tắc đặt tên nhóm bài (`section_title`):** Cấm lặp tiền tố `Bài 1:`, `Bài 2:`, `Bài 3:` trong `section_title` vì giao diện đã tự đánh số tròn thứ tự nhóm.

---

## 8. Bộ Quy Chuẩn V3.0: Tạo Bài, Định Xếp Bài, Lọc Bài, Khít Lưới & Chống Lặp Dạng

1. **Quy định lọc bài (1:1 từ B21–B75):**
   * Hàm lọc giới hạn cũ (`23_ChonCauHoiToan.html` & `ThanhTichMayChu.gs`) chỉ áp dụng cho mã nhóm legacy của `toan_b20`.
   * Toàn bộ bài từ `toan_b21` trở đi hiển thị **1:1** với file JSON trên `data-lessons` — không cắt ngầm ở tầng giao diện.
2. **Quy định chống lặp bài lớn cùng dạng trong 1 LV:**
   * Các dạng tương tác khối lớn (`matching` D3, `comparison` D7, `drag_sort` D6) xuất hiện **tối đa 1 khối / LV**.
   * Muốn tăng độ luyện tập, tăng số bài con bên trong cùng 1 khối (`D3`: 3–4 cặp nối; `D7`: 3–4 dòng so sánh; `D6`: 4 thẻ), tuyệt đối không xếp 2 khối cùng dạng nối tiếp nhau.
3. **Quy định khít lưới hiển thị (Grid Symmetry):**
   * **Đặt tính dọc / Tìm chữ số ẩn** (lưới 3 cột): bắt buộc **3 câu** (`1×3`) hoặc **6 câu** (`2×3`); cấm 4 hoặc 5 câu gây rớt thẻ lẻ.
   * **Tính nhẩm theo nhóm** (lưới 2 cột): bắt buộc **2 nhóm** (`1×2`) hoặc **4 nhóm** (`2×2`); cấm 3 nhóm gây rớt hộp lẻ.
   * **Trắc nghiệm D4:** chuẩn **3 lựa chọn** dàn 1 hàng cân đối.
4. **Quy định định xếp bài chuẩn & định mức (6–12 câu / LV):**
   * **LV1 (Học kiến thức):** Đặt tính dọc (`6 câu = 2×3`) → Tính nhẩm (`2 nhóm = 4 câu` hoặc `4 nhóm = 8 câu`) → Giải toán lời văn (`1–2 bài`).
   * **LV2 (Luyện tập):** Tính nhẩm/Đặt tính nâng cao (khít lưới) → Nối cặp (`1 khối D3 × 4 cặp`) → So sánh (`1 khối D7 × 3 dòng`) → Giải toán lời văn (`2 bài`).
   * **LV3 (Vận dụng nâng cao):** Tìm chữ số bị giấu (`3 câu = 1×3`) → Kéo thả (`1 khối D6 × 4 thẻ`) → Trắc nghiệm (`1 khối D4 × 3 chọn`) → Giải toán thực tế (`1–2 bài`).
5. **Quy định nhãn hiển thị:**
   * `section_title`: cấm tiền tố `Bài 1:`, `Bài 2:`…
   * Đặt tính / Tìm chữ số ẩn: dùng `a), b), c), d), e), g)`.
   * Lời văn (nhóm >= 2 bài): dùng `Bài 1`, `Bài 2`.
   * Thẻ tương tác (`D3–D9`): ẩn hoàn toàn nhãn kỹ thuật thừa (`Câu X`, `Dạng nối cặp`, `Trắc nghiệm`).
