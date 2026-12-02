# BỘ QUY TẮC RENDER 10D & 6 CẤU TRÚC ĐÁP ÁN GỐC (P2.0 CONTRACT)

Tài liệu này khóa chặt hợp đồng giữa **Dữ liệu bài học (30 cột `A:AD`)**, **Lớp hiển thị 10D (`D1`–`D10`)** và **Bộ chấm máy chủ 6 Cấu trúc Đáp án Gốc (`TienDoHocTap.gs`)** cho toàn bộ lộ trình 75 bài Toán lớp 2 (*Kết nối tri thức với cuộc sống*).

---

## 1. Bảng Ánh Xạ 10D Hiển Thị ↔ 6 Cấu Trúc Đáp Án Máy Chủ

| Mã D | Nhóm dạng bài & Biến thể sư phạm | `type` trên Sheet | Cấu trúc đáp án gốc (Server) | Định dạng `answer` chuẩn trên Sheet | Giới hạn bố cục (Mobile & Desktop) |
| :-: | :--- | :--- | :--- | :--- | :--- |
| **D1** | Tính nhẩm, tìm thành phần chưa biết, số liền trước/sau | `mental` | `EXACT_VALUE` | Số nguyên hoặc chuỗi chuẩn (`"37"`) | Tối đa 6 câu/nhóm; **không gắn nút nghe TTS** trên câu tính nhẩm thuần |
| **D1+** | Dãy số quy luật, bảng vào–ra nhiều ô trống | `missing_digit` | `SLOT_MAP` | Chấm qua `puzzle_json` (`{ "ans": "..." }`) | Tối đa 5 ô trống/câu |
| **D2** | Đặt tính dọc cộng (2–3 chữ số có nhớ) | `vertical` | `SLOT_MAP` | Số kết quả (`"62"`, `"514"`) + `n1, op="+", n2` | Bắt buộc có ô nhớ `carry` (`0`/`1`) |
| **D2-** | Đặt tính dọc trừ có nhớ & tìm chữ số bị giấu (`+ / -`) | `missing_digit` | `SLOT_MAP` | Chấm qua `puzzle_json` (với `op` hiển thị động qua `83_Visual_Orchestrator.html`) | Không dùng `type="vertical"` với dấu `-` để bảo toàn `41_HienThiCauHoiToan.html` khóa hash |
| **D3** | Nối cặp kết quả, cân bằng hai vế biểu thức, ghép hình–số | `matching` | `PAIR_MAP` | `L1:R1,L2:R2,L3:R3` (máy chủ tự sắp khóa) | 3–4 cặp/câu; nhãn ngắn <= 28 ký tự |
| **D4** | Trắc nghiệm 1/nhiều đáp án, chọn dấu phép tính, xác suất trực quan | `choice` | `CHOICE_SET` | `A` hoặc `A,C` (máy chủ tự sắp ID) | 3–4 phương án/câu; không ghi spoiler trong `public_variant_json` |
| **D5** | Hình phẳng & hình khối (điểm, đoạn thẳng, đường gấp khúc, tứ giác, hình trụ, khối cầu) | `geometry` | `CHOICE_SET` hoặc `PAIR_MAP` | Danh sách ID hình đúng hoặc ánh xạ vị trí | Yêu cầu `e04Approved: true` trong `visual_renderer_policy_json` |
| **D6** | Kéo thả sắp xếp thứ tự (tăng/giảm) hoặc phân loại nhóm | `drag_sort` | `SEQUENCE_BUCKET` | Thứ tự: `i2,i1,i3` (giữ đúng thứ tự) · Phân nhóm: `nhom1:i1+i3,nhom2:i2` | 3–5 thẻ kéo/câu; 2–3 rổ phân loại tối đa |
| **D7** | So sánh số / so sánh biểu thức (`<`, `>`, `=`) | `comparison` | `ROW_MAP` | 1 dòng: `<` · Nhiều dòng: `r1:<,r2:=` | Tối đa 4 dòng so sánh/thẻ |
| **D8** | Thước đo `cm/dm/m`, xem đồng hồ, ngày–giờ, tiền Việt Nam | `measurement` | `EXACT_VALUE` hoặc `ROW_MAP` | Số đo (`"14"`) hoặc giờ chuẩn `HH:MM` (`"8:30"`) | Đồng hồ chuẩn hóa `H:MM`; đơn vị ghi tách ở cột `unit` |
| **D8A/B** | Khối lượng (`kg`, cân đĩa) & Dung tích (`lít`, ca đong) | `weight` / `capacity` | `EXACT_VALUE` hoặc `ROW_MAP` | Giá trị số đo hoặc `r1:5,r2:3` | Đơn vị rõ ràng (`kg`, `l`), không trộn 2 đơn vị trong 1 ô nhập |
| **D9** | Thu thập, phân loại, kiểm đếm & Biểu đồ tranh | `pictograph` | `ROW_MAP` hoặc `EXACT_VALUE` | `q1:4,q2:7` hoặc giá trị số đếm | Yêu cầu `e04Approved: true`; tối đa 4 hàng biểu đồ trên màn hình mobile |
| **D10** | Toán lời văn 1–2 bước cho đủ 4 phép tính (`+ - × :`) | `word_problem` | `EQUATION_ANSWER` | `n1, op, n2, answer, unit` + tóm tắt phân cách dấu `\|` | Phép `+`/`×` chấp nhận đổi chỗ `n1, n2`; phép `-`/`:` **bắt buộc đúng thứ tự**; chuẩn hóa `× -> *`, `÷ -> /` |

---

## 2. Quy Tắc Bắt Buộc Về Hình Ảnh, Zero-Leak & Tinh Chỉnh CSS

1. **Ưu tiên 3 tầng hình ảnh:**
   * **Tầng 1 (Bắt buộc ưu tiên):** 288 ảnh WebP kho `KL_SH*` / `KL_M*` và 46 biểu tượng `FLUENT:*` khai báo qua `asset_id` + `visual_intent`.
   * **Tầng 2 (Toán học thuần):** SVG sinh bởi `tools/svg-asset-engine.cjs` cho thước kẻ, đồng hồ, cân, hình học, biểu đồ tranh.
   * **Tầng 3 (Tuyệt đối cấm):** Không dùng SVG tròn/vuông giữ chỗ (placeholder).
2. **Chống lộ đáp án (Zero-Leak Public Variant):** `public_variant_json` tuyệt đối không chứa bất kỳ khóa đáp án nào bị `KhoBaiHoc.gs` chặn (`answer`, `answerKey`, `correct`, `solution`, `expectedResult`...).
3. **Định dạng Toán lời văn (`D10`):** Cột `summary` bắt buộc phân cách dòng bằng dấu `|` (khớp `ml-word-summary-line`), không gắn nhãn nguồn `(SGK)` / `(VBT)` trong đề bài.
4. **Ranh giới tinh chỉnh CSS (Visual Polish):** Giữ nguyên hợp đồng DOM và tên class (`ml-*`, `g74-*`) trong Đợt 2; tinh chỉnh thẩm mỹ (bảng màu, khoảng cách, cỡ chữ) thực hiện tập trung 1 lần sau khi có đủ 3–4 bài mẫu phủ trọn 10 dạng `D1`–`D10`.
