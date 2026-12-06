# HIẾN PHÁP HỢP ĐỒNG 10 DẠNG BÀI — DỰ ÁN LỚP 2 (NEW-LOP-2)

Phiên bản: 1.0 (Khóa chuẩn cho Bước 3 — làm nền tảng cho Bước 4, Bước 5, Bước 6 và mở rộng đa môn).

---

## 1. QUY TRÌNH 3 PHA SẢN XUẤT HỌC LIỆU (CHỐNG LỆCH & CHỐNG ĐỒNG BỘ LẶP)

1. **Pha 1 — Khóa Nội Dung & Kịch Bản Trước (Content & Archetype First):**
   - Bám sát SGK/SBT/SNC (mặc định Toán Lớp 2 *Kết nối tri thức với cuộc sống* và mở rộng cho các môn khác như Tiếng Việt).
   - Chốt sẵn câu hỏi, 3 phương án trắc nghiệm (với dạng chọn), tên nhãn đối tượng nhất quán (ví dụ: nếu phân biệt bằng vị trí thì giữ tên vị trí; nếu phân biệt bằng màu sắc thì giữ tên màu thống nhất cả chữ và hình) và ánh xạ vào đúng 1 dạng bài.
   - Không đổi qua lại tên/màu/vị trí sau khi đã chốt nội dung trừ khi sửa lỗi sai kiến thức.
2. **Pha 2 — Tách Bạch Hiển Thị, Âm Đọc & Đáp Án (Public vs. Grading Separation):**
   - Tuyệt đối không đưa đáp án, lời giải đáp án hay chữ gợi ý lộ kết quả vào `public_variant_json`.
   - Tách riêng `questionText` (hiển thị ký hiệu chuẩn), `audioText` / `hintAudio` (viết bằng chữ tiếng Việt đọc tự nhiên cho TTS, không chứa ký hiệu toán học/chỗ trống thô) và cột `answer` phục vụ chấm điểm.
3. **Pha 3 — Gắn Hình Minh Họa Sau Cùng & Kiểm Duyệt 1 Lần (Visual Binding Last):**
   - Sau khi nội dung và đáp án đã ổn định, mới gắn `assetId` hoặc `visualSpec`.
   - **Thứ tự ưu tiên hình ảnh:**
     1. Ưu tiên dùng sẵn ảnh trong kho **288 WebP** (`59_Visual_Public_Assets.html`) và **46 icon Fluent** (`85_Fluent_Asset_46.html`).
     2. Nếu kho chưa có đối tượng cần thiết (ví dụ chuồn chuồn, cào cào, xe ô tô các màu riêng), dùng mã `KL_SVG_<ten>` trỏ tới kho SVG chung trên nhánh `data-lessons` hoặc 1 trong 7 mẫu SVG tham số chuẩn (`number_line`, `analog_clock`, `geometry_shapes`, `counting_objects`, `monthly_calendar`, `balance_scale`, `liquid_containers`).

---

## 2. QUY TẮC TRÌNH BÀY, CHỐNG LỘ ĐÁP ÁN & TRẢI NGHIỆM LỚP 2

### 2.1. Ẩn nhãn kỹ thuật & chú thích thừa
- Không hiển thị nhãn kỹ thuật như `"Dạng nối cặp"`, `"Trắc nghiệm"` hay các dòng trạng thái thừa đè lên mạch tư duy của học sinh. Bé tự nhận biết cách làm qua đề bài và bố cục trực quan.
- Mỗi bài toán có lời văn (`D10`), bài nối (`D3`), bài trắc nghiệm (`D4`) đứng thành một `section_id` riêng với `section_title` tiếng Việt rõ ràng.

### 2.2. Chống lộ đáp án & gợi ý thừa (Bắt buộc qua Hard Gate)
- **Cấm** ghi kết quả phép tính sẵn trong ngoặc ở các phương án lựa chọn (ví dụ cấm dạng `A. Đường 1 (dài 60 cm)` khi đề yêu cầu tự tính độ dài).
- **Cấm** gắn nhãn so sánh thiên hướng như `(Dài nhất)`, `(Ngắn nhất)`, `(Nhiều nhất)`, `(Ít nhất)`, `(Lớn nhất)`, `(Bé nhất)` vào thẻ đáp án/cột đối chiếu.
- Trong nhóm nối cặp (`D3`), các thẻ cùng cột phải đồng nhất kiểu hiển thị (ví dụ tất cả đều có icon cùng dòng chữ, hoặc tất cả thuần chữ) để không làm lệch chiều cao hàng và không tạo manh mối thị giác.

### 2.3. In đậm trọng tâm có chọn lọc (Chống rối mắt cho học sinh lớp 2)
- Không bôi đậm tràn lan toàn bộ đoạn văn, toàn bộ tên câu hoặc toàn bộ dòng lựa chọn.
- **Chỉ in đậm đúng 3 nhóm:**
  1. Con số, phép tính và đơn vị đo cốt lõi (VD: `24 cm + 35 cm`, `63 cm`, `16 cm`).
  2. Từ khóa điều kiện / câu hỏi trọng tâm (VD: **ngắn nhất**, **nhiều hơn**, **ít hơn**, **còn lại**, **tất cả**).
  3. Các dòng dữ kiện và dòng hỏi ngắn gọn trong khung **TÓM TẮT** của bài toán có lời văn (`**...**`).

### 2.4. Trắc nghiệm tối đa 3 đáp án & Giãn khoảng cách đồng đều
- **Chuẩn trắc nghiệm 3 lựa chọn:** Mỗi câu trắc nghiệm tiêu chuẩn biên soạn **3 phương án** (`A`, `B`, `C`) để xếp gọn trên 1 hàng ngang ở màn hình chuẩn, tránh rớt dòng đơn lẻ gây lệch nhịp.
- **Giãn khoảng cách khối & mục:** Đảm bảo khoảng cách giữa các khối bài/mục con và khoảng cách bên trong từng lưới thẻ luôn thoáng, đồng đều, có vùng chạm tối thiểu `44x44px`.

---

## 3. HỢP ĐỒNG CHUẨN 10 DẠNG BÀI (AUTHORING SCHEMA → 12 ROUTE GAS)

Mỗi `(lessonId, rendererId)` chỉ sử dụng **1 `skillId` thống nhất** xuyên suốt toàn bài để tránh xung đột bộ lọc của `KhoBaiHoc.gs`.

| STT | Dạng bài | Mã Authoring (`archetype`) | Route & Module GAS (`83_Visual_Orchestrator`) | Quy ước dữ liệu & Tương tác |
| :-: | :--- | :--- | :--- | :--- |
| 1 | Tính nhẩm / Điền số | `mental_blank` | `D1` (`65_D1_Type1` / `41_`) | Phép tính ngang, điền số vào ô trống; giữ giao diện gọn, không gắn nút loa thừa. |
| 2 | Đặt tính / Chữ số ẩn | `vertical_calc` | `D2` (`47_`–`52_`) | Đặt tính cột dọc có nhớ hoặc ma trận tìm chữ số ẩn có đúng 1 nghiệm duy nhất. |
| 3 | Nối cặp tương ứng | `matching_pairs` | `D3` (`66_D3_Core`, `67_D3_View`) | `leftItems` & `rightItems` (`TEXT` / `ASSET` / `MIXED`); nối bằng chạm 2 điểm hoặc kéo dây; không lộ gợi ý ở cột phải. |
| 4 | Trắc nghiệm lựa chọn | `multiple_choice` | `D4` (`68_D4_Core`, `69_D4_View`) | Chuẩn **3 lựa chọn** (`A, B, C`), không ghi đáp án tính sẵn trong ngoặc; chấm điểm theo `answer`. |
| 5 | Hình học & Tangram | `geometry_visual` | `D5` (`53_`, `54_`, `70_`) | Chế độ `SHAPE_SELECT` (chạm chọn hình + đánh số thứ tự) hoặc `TANGRAM` (xoay & ghép hình). |
| 6 | Kéo thả & Phân loại | `drag_sort` | `D6` (`71_D6_Core`, `72_D6_View`) | Chế độ `ORDER` (sắp xếp thứ tự) hoặc `SORT` (phân loại vào nhóm/giỏ), hỗ trợ chạm chọn 1 chạm. |
| 7 | So sánh biểu thức | `comparison_sign` | `D7` (`73_D7_Core`, `74_D7_View`) | So sánh 2 vế điền dấu `>`, `<`, `=`; hỗ trợ ẩn/hiện gợi ý quy đổi hoặc trực quan so sánh. |
| 8a | Đo thước & Xem giờ | `measure_ruler_clock` | `D8` (`75_D8_Core`, `76_D8_View`) | Chế độ `RULER` (đo cm/dm bằng thước) hoặc `CLOCK` (xem/xoay kim giờ, phút). |
| 8b | Đong lít & Cân đĩa | `capacity_weight` | `D8A` / `D8B` (`77_`–`79_`) | `LITER` (bình đong lít) hoặc `WEIGHT` (cân đĩa kg); đúng 2 bình hoặc 2 đĩa cân. |
| 9 | Biểu đồ tranh | `pictograph_count` | `D9` (`55_Pictograph_Core`, `56_Pictograph_View`) | Chế độ `PRACTICE` / `ASSESSMENT`, kiểu hỏi `COUNT` hoặc `COMPARE_DIFFERENCE`; hỗ trợ chạm đếm từng hình. |
| 10 | Toán có lời văn | `word_problem` | `D10` (`41_`, `80_`, `81_`) | Tách riêng từng bài theo `section_id`; khung **TÓM TẮT** in đậm có chọn lọc + ảnh minh họa rõ nét + bài giải. |

---

## 4. MẪU AUTHORING JSON CHUẨN (ĐẦU VÀO CHO BỘ BIÊN DỊCH BƯỚC 4)

```json
{
  "lesson_id": "toan_b22",
  "subject": "math",
  "grade": 2,
  "curriculum": "ket_noi_tri_thuc",
  "sections": [
    {
      "section_id": "sec_d3_1",
      "section_title": "Nối các cặp tương ứng"
    }
  ],
  "questions": [
    {
      "question_id": "toan_b22_lv2_d3_01",
      "section_id": "sec_d3_1",
      "level": "LV2",
      "archetype": "matching_pairs",
      "prompt": "Nối mỗi phép tính với kết quả đúng:",
      "audio_text": "Nối mỗi phép tính với kết quả đúng.",
      "visual_asset_id": "",
      "left": [
        { "id": "L1", "text": "28 + 14", "asset_id": "" },
        { "id": "L2", "text": "35 + 17", "asset_id": "" },
        { "id": "L3", "text": "46 + 19", "asset_id": "" }
      ],
      "right": [
        { "id": "R1", "text": "52" },
        { "id": "R2", "text": "65" },
        { "id": "R3", "text": "42" }
      ],
      "answer": "L1:R3,L2:R1,L3:R2",
      "explanation": "28 + 14 = 42; 35 + 17 = 52; 46 + 19 = 65."
    }
  ]
}
```

---

## PHỤ LỤC BẮT BUỘC: NGUYÊN TẮC ĐỒNG BỘ & LỘ TRÌNH ĐỘNG

Áp dụng bắt buộc cho mọi bài học mới (Toán, Tiếng Việt, Tiếng Anh) khi mở rộng hàng loạt lên `new-lop-2-data` và Google Apps Script (GAS):

1. **Cấm hardcode danh sách bài học trên Web App (Single Source of Truth = `01_Bai_hoc`):**
   * Màn hình Lộ trình học (`12_DuLieuLoTrinh.html`) bắt buộc tự nạp danh sách bài học động từ `layDanhSachLoTrinhTuSheet()` (`DuLieuToanSheet.gs`).
   * Mảng tĩnh `subjectRoadmaps` chỉ đóng vai trò fallback khởi tạo, không bao giờ phải sửa tay `12_DuLieuLoTrinh.html` hay Deploy lại Web App chỉ để thêm bài học mới.

2. **Chuẩn hóa bắt buộc schema `manifest.json` bằng code (cấm sửa tay):**
   * Mọi phần tử trong `data/lessons/manifest.json` bắt buộc có đủ các trường: `lesson_id`, `title`, `file`, `rawUrl`, `questionCount`, `question_count`, `version`, `sha256` (hash thật của file bài học), `updatedAt` (camelCase chuẩn ISO).
   * Thiếu bất kỳ trường nào ở trên sẽ bị chặn bởi `tools/kiem-duyet-lo-trinh-dong.cjs` trước khi push nhánh `data-lessons`.

3. **Hủy sạch cả Cache bài học lẫn Cache lộ trình sau mỗi lần đồng bộ:**
   * Hàm `dongBoBaiHocTuGitHub()` (`DongBoGitHub.gs`) sau khi ghi Sheet thành công phải xóa cả cache từng bài (`kho_bai_*`) và cache danh sách lộ trình (`kho_lo_trinh_v1`) để Web App hiển thị bài mới ngay lập tức.

4. **Khớp 100% `sections` trong Authoring JSON:**
   * Mọi `section_id` được câu hỏi tham chiếu bắt buộc phải khai báo trong mảng `sections` kèm `section_title` tiếng Việt rõ nghĩa; `tools/lesson-compiler.cjs` sẽ báo lỗi cứng nếu phát hiện câu hỏi thiếu khai báo mục.
