# BÁO CÁO TỔNG HỢP KIẾN TRÚC LỚP BÀI HỌC B01–B75, KIỂM TOÁN HỆ THỐNG BE-HOC & LỘ TRÌNH PR 4 (`D1_MULTI_V1`)

- **Dự án:** KidLearn — Toán Lớp 2 (Kết nối tri thức với cuộc sống — KNTT; mở rộng CTST & Cánh Diều)
- **Phiên bản chuẩn áp dụng:** `KL_SPEC_V2.1` (`V2.1.4`), `KL_GUARDRAILS_V1.3.1`, `KL_LESSON_MANIFEST_V1.0`, `KL_KNTT_G2_PROGRESSION_V1.1`
- **Ngày xuất bản hồ sơ bàn giao:** 31/12/2026
- **Mục đích:** Lưu trữ chuẩn hóa toàn bộ kết luận kỹ thuật, lược đồ dữ liệu, công cụ kiểm toán và bảng đối chiếu để làm việc với đội phát triển (`be-hoc`), đội dữ liệu (`data-lessons`) và bộ phận QA/QC.

---

## Tóm tắt điều hành (Executive Summary)

1. **Không xây dựng lại từ đầu 75 bài học (`B01`–`B75`):** Kho đặc tả `D01`–`D12` đã phủ đủ **295 biến thể**, **630 tiểu dạng**, **769 error hooks**, **629 test vectors** và **75/75 bài học KNTT**. Trục `B01`–`B75` chỉ cần xây một lớp điều phối mỏng (**Lesson Manifest**) trỏ tham chiếu bằng ID về `D01`–`D12` nhằm bảo toàn nguyên tắc *một nguồn chân lý duy nhất* và tiết kiệm 80–85% công sức.
2. **Hoàn thiện bộ khung kỹ thuật sẵn chạy cho `B01`–`B75`:** Đã thiết kế lược đồ JSON Schema `lesson_manifest.schema.json` (`KL_LESSON_MANIFEST_V1.0`), hồ sơ tiến độ `kntt_g2_progression_profiles.json` (14 chủ đề, 29 mốc khóa `intra_semester_lock`, 75 tên bài chuẩn KNTT, 75 gói thẻ kiến thức sư phạm đạt 0 lỗi guardrail) và công cụ Python `audit_lessons_b01_b75.py`.
3. **Đính chính 2 mốc tiến độ quan trọng theo SGK KNTT:** (a) `toan_b32` (*Luyện tập chung* — đồng hồ, lịch) thuộc **Chủ đề 6** (`B29`–`B32`), Chủ đề 7 bắt đầu từ `B33`–`B36`; (b) Chủ đề 12 sắp đúng thứ tự `B59` (Cộng không nhớ) → `B60` (Cộng có nhớ 1 lượt) → `B61` (Trừ không nhớ) → `B62`–`B63` (Trừ có nhớ 1 lượt & LTC).
4. **Kiểm toán & nâng cấp bảng `KIDLEARN_TOAN2_DEEP_AUDIT_QA_QC_AND_SYSTEM_LOCKS_V1`:** Đã đánh giá 4 tab hiện hữu, chỉ ra **5 lỗ hổng kiến trúc** khi nối `be-hoc` với bộ đặc tả mới, đồng thời cập nhật trực tiếp **lộ trình PR 4A–4E** lên tab `04_System_Locks_PR_Plan` và tạo tab mới **`05_Mapping_28_Widgets_D1`** ánh xạ đủ **28 widget `NEW_D1_WIDGET` + 9 widget lõi `REUSE_D1` = 37 template `D1_MULTI_V1`**.

---

## Phần 1. Kiến trúc 2 tầng: Kho Dạng bài (`D01`–`D12`) vs Lớp Bài học (`B01`–`B75`)

### 1.1. Phân tách vai trò kiến trúc

| Tiêu chí | Lớp Dạng bài (`D01`–`D12`) — *Đã xây* | Lớp Bài học (`B01`–`B75`) — *Lắp ráp* |
| :--- | :--- | :--- |
| **Vai trò kiến trúc** | **Kho động cơ sinh đề (Variant Engine):** chứa toàn bộ công thức sinh số, kiểm nghiệm, chấm điểm, bắt bẫy lỗi và định tuyến widget. | **Lớp điều phối chương trình (Lesson Manifest):** tham chiếu ID về `D01`–`D12` để lắp ghép thành từng tiết học theo tiến độ SGK. |
| **Độ chi tiết dữ liệu** | Rất nặng (`params`, `constraints`, `error_hooks`, `solver_spec`, `test_vectors`, `payload`, `tts_rules`). | Rất nhẹ (`core_slots[]`, `review_slots[]` trỏ `{ variant_id, sub_mode_ids, param_override }`, `intra_semester_lock` và thẻ kiến thức). |
| **Mức độ đối chiếu SGK** | Đã đối chiếu sâu theo từng dạng bài trên toàn khung 75 bài KNTT + mở rộng CTST/CD. | Chỉ đối chiếu chéo theo cụm chủ đề để khóa tiến độ nội bộ học kỳ và vá bài mỏng/trải nghiệm. |

### 1.2. Bốn khoảng trống bắt buộc xử lý ở lớp `B01`–`B75`

1. **Khóa tiến độ nội bộ trong từng học kỳ (`intra_semester_lock`):** Chặn kiến thức dạy sau lọt về bài dạy trước bên trong cùng học kỳ (ví dụ: trong HK1, Bài 05 không nhớ chưa được lọt cộng qua 10 Bài 07 hay trừ có nhớ Bài 23; trong HK2, Bài 39 Bảng nhân 2 chưa được lọt Bảng nhân 5 Bài 40 hay Bảng chia 2 Bài 43).
2. **Kiểm toán ngược độ phủ & đóng nhãn `[CẦN XÁC MINH SGK]`:** Đảo ma trận từ 12 tệp `d01..d12_spec.json` sang `toan_b01..toan_b75` để phát hiện ngay bài rỗng/mỏng (`< 3` biến thể), bài thực hành trải nghiệm (`B17`, `B27`, `B31`, `B57`, `B67`) và các vị trí còn nhãn kế thừa.
3. **Tầng sư phạm của tiết học (`pedagogy`):** Bổ sung mục tiêu học tập (`learning_objectives`), bài tiên quyết (`prerequisite_lessons`), thẻ tóm tắt lý thuyết + quy tắc nhớ + ví dụ mẫu (`knowledge_card`) và tỷ trọng câu lõi/ôn tập + phân bổ `LV1`/`LV2`/`LV3`.
4. **Điều kiện đủ bộ 12/12 tệp Final (`V2.1.4`):** Toàn bộ 12 nhóm `D01`–`D12` (295 biến thể, 630 tiểu dạng, 28 widget mới, 629 test vectors) phải đạt 0 errors/0 warnings trước khi xuất bản chính thức manifest 75 bài.

### 1.3. Quy mô kho đặc tả 12 nhóm `D01`–`D12` nền tảng

| Nhóm | Tệp | Nội dung chính | Biến thể | Tiểu dạng | Widget mới | Error Hooks | Test Vectors | Bài KNTT |
| :---: | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **D01** | `d01_spec.json` | Đọc, viết, cấu tạo số & Ước lượng (PV 100 & PV 1 000) | 25 | 45 | 0 | 72 | 51 | 12 |
| **D02** | `d02_spec.json` | Tia số, Số liền trước/sau, So sánh & Sắp xếp | 30 | 72 | 2 | 94 | 60 | 12 |
| **D03** | `d03_spec.json` | Đặt tính rồi tính cộng/trừ (PV 100 & PV 1 000) | 20 | 49 | 1 | 47 | 40 | 17 |
| **D04** | `d04_spec.json` | Tính nhẩm, Biểu thức 2 dấu & Bảng nhân/chia 2 và 5 | 26 | 59 | 1 | 77 | 71 | 36 |
| **D05** | `d05_spec.json` | Tìm thành phần phép tính & Điền số khuyết 1 bước | 25 | 56 | 2 | 65 | 50 | 32 |
| **D06** | `d06_spec.json` | Trắc nghiệm & Xét Đúng/Sai | 24 | 46 | 2 | 67 | 55 | 51 |
| **D07** | `d07_spec.json` | Nối ghép & Tô màu phân loại | 24 | 54 | 1 | 51 | 49 | 60 |
| **D08** | `d08_spec.json` | Nhận dạng, Đếm hình, Quy luật & Đường gấp khúc | 29 | 61 | 5 | 75 | 59 | 14 |
| **D09** | `d09_spec.json` | Đo lường, Đồng hồ, Lịch & Tiền Việt Nam | 33 | 63 | 5 | 69 | 66 | 30 |
| **D10** | `d10_spec.json` | Thu thập, Kiểm đếm, Biểu đồ tranh & Xác suất | 20 | 41 | 3 | 44 | 40 | 6 |
| **D11** | `d11_spec.json` | Giải toán có lời văn (1 bước tính) | 21 | 46 | 2 | 60 | 45 | 40 |
| **D12** | `d12_spec.json` | Bài toán ngược, Tổ hợp, Mê cung & Đố vui tư duy | 18 | 38 | 4 | 48 | 43 | 19 |
| **TỔNG** | **12 tệp Final** | **Phủ trọn 75/75 bài KNTT (0 bài thiếu, 0 trùng widget)** | **295** | **630** | **28** | **769** | **629** | **75/75** |

---

## Phần 2. Lược đồ chuẩn `KL_LESSON_MANIFEST_V1.0` & Công cụ kiểm toán ngược

- **Tệp lược đồ:** `03_Schemas_Va_Du_Lieu_JSON/lesson_manifest.schema.json` (JSON Schema Draft 2020-12).
- **Tệp hồ sơ tiến độ & sư phạm:** `03_Schemas_Va_Du_Lieu_JSON/kntt_g2_progression_profiles.json` (`KL_KNTT_G2_PROGRESSION_V1.1`, 125.451 bytes, UTF-8 không BOM, LF, 0 lỗi kiểm định).
- **Tệp công cụ Python:** `04_Cong_Cu_Kiem_Toan/audit_lessons_b01_b75.py` (Python 3.9+ thuần thư viện chuẩn, đã tích hợp đầy đủ `--progression-profiles`, nạp tự động 14 chủ đề, 29 mốc khóa, 75 tên bài và 75 gói `pedagogy`).

### Hai chế độ vận hành của `audit_lessons_b01_b75.py`

```bash
# Chế độ 1: Kiểm toán ngược 12 tệp D01..D12 -> 75 bài và xuất khung nháp Manifest đầy đủ
python 04_Cong_Cu_Kiem_Toan/audit_lessons_b01_b75.py \
  --specs-dir <thu_muc_chua_d01_d12> \
  --guardrails global_grade2_guardrails.json \
  --progression-profiles 03_Schemas_Va_Du_Lieu_JSON/kntt_g2_progression_profiles.json \
  --out-dir audit_lessons_out \
  --emit-draft-manifest

# Chế độ 2: Kiểm định nghiêm ngặt tệp Manifest hoàn chỉnh trước khi biên dịch data-lessons
python 04_Cong_Cu_Kiem_Toan/audit_lessons_b01_b75.py \
  --specs-dir <thu_muc_chua_d01_d12> \
  --guardrails global_grade2_guardrails.json \
  --manifest lessons_b01_b75_manifest.json \
  --out-dir audit_lessons_out \
  --strict
```

---

## Phần 3. Khung 14 Chủ đề, 29 Mốc `intra_semester_lock` & 75 Bài học chuẩn SGK KNTT

### 3.1. Bảng 29 mốc mở khóa lũy tiến (`M01`–`M25`)

| # | Profile ID | HK | Phạm vi bài | Trần số | Phép tính | Nhớ/Mượn | Bảng ×/: | Đơn vị mở lũy tiến |
| :-: | :--- | :-: | :-: | :-: | :-: | :-: | :-: | :--- |
| 1 | `M01_ON_TAP_PV100_KHONG_NHO` | HK1 | B01–B06 | `100` | `+, -` | `NONE` | `-` | cm, giờ, ngày, tuần |
| 2 | `M02_CONG_QUA_10_PV20` | HK1 | B07–B10 | `20` | `+, -` | `CARRY_1` | `-` | cm, giờ, ngày, tuần |
| 3 | `M03_TRU_QUA_10_PV20_GK1` | HK1 | B11–B14 | `20` | `+, -` | `CARRY_OR_BORROW_1` | `-` | cm, giờ, ngày, tuần |
| 4 | `M04A_KHOI_LUONG_KG` | HK1 | B15 | `100` | `+, -` | `CARRY_OR_BORROW_1` | `-` | cm, kg, giờ, ngày, tuần |
| 5 | `M04B_DUNG_TICH_LIT` | HK1 | B16–B18 | `100` | `+, -` | `CARRY_OR_BORROW_1` | `-` | cm, kg, l, giờ, ngày, tuần |
| 6 | `M05_CONG_CO_NHO_PV100` | HK1 | B19–B21 | `100` | `+, -` | `CARRY_1` | `-` | cm, kg, l, giờ, ngày, tuần |
| 7 | `M06_TRU_CO_NHO_PV100` | HK1 | B22–B24 | `100` | `+, -` | `CARRY_OR_BORROW_1` | `-` | cm, kg, l, giờ, ngày, tuần |
| 8 | `M07_HINH_PHANG_HK1` | HK1 | B25–B28 | `100` | `+, -` | `CARRY_OR_BORROW_1` | `-` | cm, kg, l, giờ, ngày, tuần |
| 9 | `M08A_NGAY_GIO_PHUT` | HK1 | B29 | `100` | `+, -` | `CARRY_OR_BORROW_1` | `-` | cm, kg, l, giờ, phút, ngày, tuần |
| 10 | `M08B_NGAY_THANG_LICH_LTC` | HK1 | B30–B32 | `100` | `+, -` | `CARRY_OR_BORROW_1` | `-` | cm, kg, l, giờ, phút, ngày, tuần, tháng |
| 11 | `M09_ON_TAP_CUOI_HK1` | HK1 | B33–B36 | `100` | `+, -` | `CARRY_OR_BORROW_1` | `-` | cm, kg, l, giờ, phút, ngày, tuần, tháng |
| 12 | `M10_KHAI_NIEM_PHEP_NHAN` | HK2 | B37–B38 | `100` | `+, -, ×` | `CARRY_OR_BORROW_1` | `-` | cm, kg, l, giờ, phút, ngày, tuần, tháng |
| 13 | `M11_BANG_NHAN_2` | HK2 | B39 | `100` | `+, -, ×` | `CARRY_OR_BORROW_1` | `2` | cm, kg, l, giờ, phút, ngày, tuần, tháng |
| 14 | `M12_BANG_NHAN_5` | HK2 | B40 | `100` | `+, -, ×` | `CARRY_OR_BORROW_1` | `2, 5` | cm, kg, l, giờ, phút, ngày, tuần, tháng |
| 15 | `M13_KHAI_NIEM_PHEP_CHIA` | HK2 | B41–B42 | `100` | `+, -, ×, :` | `CARRY_OR_BORROW_1` | `2, 5` | cm, kg, l, giờ, phút, ngày, tuần, tháng |
| 16 | `M14_BANG_CHIA_2` | HK2 | B43 | `100` | `+, -, ×, :` | `CARRY_OR_BORROW_1` | `2, 5` | cm, kg, l, giờ, phút, ngày, tuần, tháng |
| 17 | `M15_BANG_CHIA_5_LTC` | HK2 | B44–B45 | `100` | `+, -, ×, :` | `CARRY_OR_BORROW_1` | `2, 5` | cm, kg, l, giờ, phút, ngày, tuần, tháng |
| 18 | `M16_KHOI_TRU_KHOI_CAU` | HK2 | B46–B47 | `100` | `+, -, ×, :` | `CARRY_OR_BORROW_1` | `2, 5` | cm, kg, l, giờ, phút, ngày, tuần, tháng |
| 19 | `M17_SO_TRON_TRAM_CHUC_PV1000` | HK2 | B48–B50 | `1000` | `+, -, ×, :` | `CARRY_OR_BORROW_1` | `2, 5` | cm, kg, l, giờ, phút, ngày, tuần, tháng |
| 20 | `M18_SO_3_CHU_SO_GK2` | HK2 | B51–B54 | `1000` | `+, -, ×, :` | `CARRY_OR_BORROW_1` | `2, 5` | cm, kg, l, giờ, phút, ngày, tuần, tháng |
| 21 | `M19_DO_DAI_DM_M_KM` | HK2 | B55 | `1000` | `+, -, ×, :` | `CARRY_OR_BORROW_1` | `2, 5` | cm, dm, m, km, kg, l, giờ, phút, ngày, tuần, tháng |
| 22 | `M20_TIEN_VN_DO_DAI_LTC` | HK2 | B56–B58 | `1000` | `+, -, ×, :` | `CARRY_OR_BORROW_1` | `2, 5` | cm, dm, m, km, kg, l, giờ, phút, ngày, tuần, tháng, đồng |
| 23 | `M21_CONG_KHONG_NHO_PV1000` | HK2 | B59 | `1000` | `+, -, ×, :` | `NONE` | `2, 5` | cm, dm, m, km, kg, l, giờ, phút, ngày, tuần, tháng, đồng |
| 24 | `M22_CONG_CO_NHO_1LUOT_PV1000` | HK2 | B60 | `1000` | `+, -, ×, :` | `CARRY_1` | `2, 5` | cm, dm, m, km, kg, l, giờ, phút, ngày, tuần, tháng, đồng |
| 25 | `M23A_TRU_KHONG_NHO_PV1000` | HK2 | B61 | `1000` | `+, -, ×, :` | `CARRY_1` | `2, 5` | cm, dm, m, km, kg, l, giờ, phút, ngày, tuần, tháng, đồng |
| 26 | `M23B_TRU_CO_NHO_1LUOT_PV1000_LTC` | HK2 | B62–B63 | `1000` | `+, -, ×, :` | `CARRY_OR_BORROW_1` | `2, 5` | cm, dm, m, km, kg, l, giờ, phút, ngày, tuần, tháng, đồng |
| 27 | `M24A_KIEM_DEM_BIEU_DO_TRANH` | HK2 | B64–B65 | `1000` | `+, -, ×, :` | `CARRY_OR_BORROW_1` | `2, 5` | cm, dm, m, km, kg, l, giờ, phút, ngày, tuần, tháng, đồng |
| 28 | `M24B_XAC_SUAT_THUC_HANH` | HK2 | B66–B67 | `1000` | `+, -, ×, :` | `CARRY_OR_BORROW_1` | `2, 5` | cm, dm, m, km, kg, l, giờ, phút, ngày, tuần, tháng, đồng |
| 29 | `M25_ON_TAP_CUOI_NAM_CK2` | HK2 | B68–B75 | `1000` | `+, -, ×, :` | `CARRY_OR_BORROW_1` | `2, 5` | cm, dm, m, km, kg, l, giờ, phút, ngày, tuần, tháng, năm, đồng |

### 3.2. Danh mục 75 bài học chuẩn KNTT & Thẻ kiến thức rút gọn (`B01`–`B75`)

| Mã bài | HK | Loại tiết | Tên bài chuẩn SGK KNTT | Ghi nhớ cốt lõi (`key_rule_vi`) |
| :--- | :-: | :--- | :--- | :--- |
| `toan_b01` | HK1 | `NEW_KNOWLEDGE` | Bài 1: Ôn tập các số đến 100 | Đọc số hàng chục trước, hàng đơn vị sau; so sánh số có hai chữ số từ hàng chục trước rồi đến hàng đơn vị. |
| `toan_b02` | HK1 | `NEW_KNOWLEDGE` | Bài 2: Tia số. Số liền trước, số liền sau | Muốn tìm số liền trước của một số (khác 0), ta bớt đi 1; muốn tìm số liền sau, ta thêm vào 1. |
| `toan_b03` | HK1 | `NEW_KNOWLEDGE` | Bài 3: Các thành phần của phép cộng, phép trừ | Cộng thì có Số hạng + Số hạng = Tổng; Trừ thì có Số bị trừ - Số trừ = Hiệu. |
| `toan_b04` | HK1 | `NEW_KNOWLEDGE` | Bài 4: Hơn, kém nhau bao nhiêu | Muốn biết số lớn hơn số bé (hoặc số bé kém số lớn) bao nhiêu đơn vị, ta lấy số lớn trừ đi số bé. |
| `toan_b05` | HK1 | `NEW_KNOWLEDGE` | Bài 5: Ôn tập phép cộng, phép trừ (không nhớ) trong phạm vi 100 | Đặt tính thẳng cột theo hàng; tính từ phải sang trái; với dãy hai dấu cộng, trừ thì tính lần lượt từ trái sang phải. |
| `toan_b06` | HK1 | `PRACTICE` | Bài 6: Luyện tập chung | Kiểm tra kỹ yêu cầu đề bài: không đặt chữ số 0 ở hàng chục khi lập số có hai chữ số; cộng trừ thẳng cột. |
| `toan_b07` | HK1 | `NEW_KNOWLEDGE` | Bài 7: Phép cộng (qua 10) trong phạm vi 20 | Tách số sau để gộp cho đủ 10, rồi lấy 10 cộng với phần còn lại. |
| `toan_b08` | HK1 | `NEW_KNOWLEDGE` | Bài 8: Bảng cộng (qua 10) | Ghi nhớ nhóm phép cộng có cùng tổng và dùng tính chất đổi chỗ số hạng để nhẩm nhanh. |
| `toan_b09` | HK1 | `NEW_KNOWLEDGE` | Bài 9: Bài toán về thêm, bớt một số đơn vị | Đọc kỹ hành động trong đề: thêm vào thì làm phép cộng (+), bớt đi thì làm phép trừ (-). |
| `toan_b10` | HK1 | `PRACTICE` | Bài 10: Luyện tập chung | Tính từ trái sang phải, ưu tiên nhận ra cặp cộng tròn 10 để kiểm tra lại kết quả. |
| `toan_b11` | HK1 | `NEW_KNOWLEDGE` | Bài 11: Phép trừ (qua 10) trong phạm vi 20 | Cách tách nhanh: 10 trừ đi số trừ, được bao nhiêu cộng thêm chữ số hàng đơn vị của số bị trừ. |
| `toan_b12` | HK1 | `NEW_KNOWLEDGE` | Bài 12: Bảng trừ (qua 10) | Muốn thử lại phép trừ qua 10, lấy hiệu cộng với số trừ; nếu đúng bằng số bị trừ là chính xác. |
| `toan_b13` | HK1 | `NEW_KNOWLEDGE` | Bài 13: Bài toán về nhiều hơn, ít hơn một số đơn vị | Xác định xem đối tượng cần tìm là số lớn hay số bé: tìm số lớn thì cộng (+), tìm số bé thì trừ (-). |
| `toan_b14` | HK1 | `MIDTERM_EXAM` | Bài 14: Luyện tập chung | Biểu thức chỉ có dấu cộng và trừ luôn tính lần lượt từ trái sang phải; đọc kỹ đề lời văn để chọn đúng phép tính. |
| `toan_b15` | HK1 | `NEW_KNOWLEDGE` | Bài 15: Ki-lô-gam | Khi cộng hoặc trừ các số đo cùng đơn vị kg, ta tính phần số trước rồi viết kèm đơn vị kg ở kết quả. |
| `toan_b16` | HK1 | `NEW_KNOWLEDGE` | Bài 16: Lít | Cộng hoặc trừ các số đo cùng đơn vị l giống như cộng trừ số tự nhiên, nhớ giữ nguyên đơn vị l ở kết quả. |
| `toan_b17` | HK1 | `EXPERIENCE_ACTIVITY` | Bài 17: Thực hành và trải nghiệm với các đơn vị ki-lô-gam, lít | Dùng đơn vị kg cho độ nặng của vật rắn (gạo, quả, cặp sách) và dùng đơn vị l cho chất lỏng (nước, sữa, dầu ăn). |
| `toan_b18` | HK1 | `PRACTICE` | Bài 18: Luyện tập chung | Chỉ cộng hoặc trừ các số đo có cùng đơn vị (kg với kg, l với l) và luôn ghi đơn vị sau kết quả. |
| `toan_b19` | HK1 | `NEW_KNOWLEDGE` | Bài 19: Phép cộng (có nhớ) số có hai chữ số với số có một chữ số | Đặt số có một chữ số thẳng cột hàng đơn vị; cộng từ phải sang trái và nhớ cộng thêm 1 vào hàng chục. |
| `toan_b20` | HK1 | `NEW_KNOWLEDGE` | Bài 20: Phép cộng (có nhớ) số có hai chữ số với số có hai chữ số | Cộng đơn vị trước, có nhớ 1 thì cộng gộp vào tổng hai chữ số hàng chục (tổng kết quả không vượt quá 100). |
| `toan_b21` | HK1 | `PRACTICE` | Bài 21: Luyện tập chung | Luôn đặt thẳng hàng đơn vị dù số ngắn viết trước hay sau; khi tổng đơn vị bằng 10 thì viết 0 nhớ 1. |
| `toan_b22` | HK1 | `NEW_KNOWLEDGE` | Bài 22: Phép trừ (có nhớ) số có hai chữ số cho số có một chữ số | Không trừ được ở hàng đơn vị thì lấy 10 cộng chữ số đơn vị rồi trừ; nhớ trả 1 (bớt 1) ở hàng chục. |
| `toan_b23` | HK1 | `NEW_KNOWLEDGE` | Bài 23: Phép trừ (có nhớ) số có hai chữ số cho số có hai chữ số | Trừ từ phải sang trái; khi có mượn ở hàng đơn vị phải trừ thêm 1 ở hàng chục; nếu hàng chục ra 0 thì không viết số 0 đứng đầu. |
| `toan_b24` | HK1 | `PRACTICE` | Bài 24: Luyện tập chung | Trước khi đặt tính phải nhìn kỹ dấu + hay dấu -; thử lại phép trừ bằng phép cộng ngược. |
| `toan_b25` | HK1 | `NEW_KNOWLEDGE` | Bài 25: Điểm, đoạn thẳng, đường thẳng, đường cong, ba điểm thẳng hàng | Đặt mép thước thẳng đi qua hai điểm; nếu điểm thứ ba cũng nằm sát mép thước thì ba điểm đó thẳng hàng. |
| `toan_b26` | HK1 | `NEW_KNOWLEDGE` | Bài 26: Đường gấp khúc. Hình tứ giác | Độ dài đường gấp khúc bằng tổng độ dài các đoạn thẳng của nó (cùng đơn vị đo). |
| `toan_b27` | HK1 | `EXPERIENCE_ACTIVITY` | Bài 27: Thực hành gấp, cắt, ghép, xếp hình. Vẽ đoạn thẳng | Vẽ đoạn thẳng luôn bắt đầu chấm từ vạch số 0 trên thước kẻ và đặt tên hai đầu mút bằng chữ in hoa. |
| `toan_b28` | HK1 | `PRACTICE` | Bài 28: Luyện tập chung | Đếm hình theo thứ tự mảnh đơn trước, rồi ghép đôi, ghép ba; không bỏ quên đoạn thẳng ghép qua điểm giữa. |
| `toan_b29` | HK1 | `NEW_KNOWLEDGE` | Bài 29: Ngày – giờ, giờ – phút | Đổi giờ chiều/tối sang hệ 24 giờ bằng cách lấy giờ 12h cộng thêm 12 (ví dụ 2 giờ chiều là 14 giờ). |
| `toan_b30` | HK1 | `NEW_KNOWLEDGE` | Bài 30: Ngày – tháng | Cùng một thứ trong tuần thì hai ngày liền kề cách nhau đúng 7 ngày (cộng thêm 7 hoặc trừ đi 7). |
| `toan_b31` | HK1 | `EXPERIENCE_ACTIVITY` | Bài 31: Thực hành và trải nghiệm xem đồng hồ, xem lịch | Luôn xem buổi (sáng, trưa, chiều, tối) khi nối đồng hồ với hoạt động và kiểm tra đúng vị trí hai kim. |
| `toan_b32` | HK1 | `PRACTICE` | Bài 32: Luyện tập chung | Khi bước qua ngày cuối cùng của tháng (30 hoặc 31), ngày tiếp theo quay về ngày 1 của tháng kế tiếp. |
| `toan_b33` | HK1 | `REVIEW_TOPIC` | Bài 33: Ôn tập phép cộng, phép trừ trong phạm vi 20, 100 | Từ một phép cộng a + b = c luôn viết được hai phép trừ đối chứng c - a = b và c - b = a. |
| `toan_b34` | HK1 | `REVIEW_TOPIC` | Bài 34: Ôn tập hình phẳng | Muốn tìm độ dài một đoạn thành phần khi biết tổng hai đoạn thẳng hàng, ta lấy đoạn lớn trừ đi đoạn đã biết. |
| `toan_b35` | HK1 | `REVIEW_TOPIC` | Bài 35: Ôn tập đo lường | Kiểm tra kỹ đơn vị đo trong câu hỏi để không nhầm giữa kg, l và cm khi viết đáp số. |
| `toan_b36` | HK1 | `FINAL_EXAM` | Bài 36: Ôn tập chung | Đọc kỹ từng yêu cầu, đặt tính thẳng cột, kiểm tra lại phép cộng/trừ có nhớ và không quên đơn vị ở đáp số. |
| `toan_b37` | HK2 | `NEW_KNOWLEDGE` | Bài 37: Phép nhân | Giá trị mỗi nhóm đứng trước dấu ×, số lần lấy (số nhóm) đứng sau dấu ×. |
| `toan_b38` | HK2 | `NEW_KNOWLEDGE` | Bài 38: Thừa số, tích | Thừa số × Thừa số = Tích; muốn tìm tích khi chưa thuộc bảng, ta viết thành tổng các số hạng bằng nhau. |
| `toan_b39` | HK2 | `NEW_KNOWLEDGE` | Bài 39: Bảng nhân 2 | Mỗi khi tăng thừa số thứ hai thêm 1, tích trong bảng nhân 2 tăng thêm 2; lưu ý không nhầm dấu × với dấu +. |
| `toan_b40` | HK2 | `NEW_KNOWLEDGE` | Bài 40: Bảng nhân 5 | Tích trong bảng nhân 5 luôn tận cùng bằng 5 (khi nhân số lẻ) hoặc 0 (khi nhân số chẵn). |
| `toan_b41` | HK2 | `NEW_KNOWLEDGE` | Bài 41: Phép chia | Từ phép nhân a × b = c (với bảng 2 và 5), ta lập được hai phép chia c : a = b và c : b = a. |
| `toan_b42` | HK2 | `NEW_KNOWLEDGE` | Bài 42: Số bị chia, số chia, thương | Số bị chia : Số chia = Thương; cẩn thận không đảo nhầm vị trí giữa số bị chia và số chia. |
| `toan_b43` | HK2 | `NEW_KNOWLEDGE` | Bài 43: Bảng chia 2 | Muốn nhẩm a : 2, hãy nghĩ xem 2 nhân mấy thì bằng a. |
| `toan_b44` | HK2 | `NEW_KNOWLEDGE` | Bài 44: Bảng chia 5 | Muốn nhẩm a : 5, hãy nghĩ xem 5 nhân mấy thì bằng a; ghi nhớ 5 : 5 = 1. |
| `toan_b45` | HK2 | `PRACTICE` | Bài 45: Luyện tập chung | Nhìn kỹ dấu × hay dấu : trước khi tính; với phép nhân lời văn luôn viết giá trị 1 nhóm × số nhóm. |
| `toan_b46` | HK2 | `NEW_KNOWLEDGE` | Bài 46: Khối trụ, khối cầu | Khối trụ có 2 mặt tròn phẳng nên đứng được; khối cầu không có mặt phẳng (quả trứng gà không phải khối cầu). |
| `toan_b47` | HK2 | `PRACTICE` | Bài 47: Luyện tập chung | Khi tìm hình tiếp theo trong dãy, hãy khoanh cụm hình lặp lại đầu tiên rồi đếm lần lượt theo chu kỳ. |
| `toan_b48` | HK2 | `NEW_KNOWLEDGE` | Bài 48: Đơn vị, chục, trăm, nghìn | Ghi nhớ bậc đổi thập phân: 1 chục = 10 đơn vị, 1 trăm = 10 chục, 1 nghìn = 10 trăm = 1 000. |
| `toan_b49` | HK2 | `NEW_KNOWLEDGE` | Bài 49: Các số tròn trăm, tròn chục | Mọi số tròn trăm cũng là số tròn chục; không được bỏ rơi chữ số 0 ở hàng đơn vị khi viết số tròn chục. |
| `toan_b50` | HK2 | `NEW_KNOWLEDGE` | Bài 50: So sánh các số tròn trăm, tròn chục | So sánh các số có ba chữ số từ trái sang phải: hàng trăm trước, rồi đến hàng chục. |
| `toan_b51` | HK2 | `NEW_KNOWLEDGE` | Bài 51: Số có ba chữ số | Hàng chục bằng 0 thì đọc 'linh' và viết rõ chữ số 0 giữ chỗ (không viết 305 thành 35); không đọc 'linh lăm'. |
| `toan_b52` | HK2 | `NEW_KNOWLEDGE` | Bài 52: Viết số thành tổng các trăm, chục, đơn vị | Bỏ '+ 0' khi khai triển; khi gộp tổng như 400 + 8 phải giữ chữ số 0 ở hàng chục để thành 408 (không phải 48 hay 480). |
| `toan_b53` | HK2 | `NEW_KNOWLEDGE` | Bài 53: So sánh các số có ba chữ số | Đếm số chữ số trước; nếu cùng 3 chữ số thì so sánh từ trái sang phải: hàng trăm, hàng chục, rồi hàng đơn vị. |
| `toan_b54` | HK2 | `MIDTERM_EXAM` | Bài 54: Luyện tập chung | Khi tìm chữ số ẩn trong bất đẳng thức (như 263 < 2?3), so sánh từng hàng từ trái sang phải để chọn hết chữ số phù hợp. |
| `toan_b55` | HK2 | `NEW_KNOWLEDGE` | Bài 55: Đề-xi-mét. Mét. Ki-lô-mét | Ghi nhớ bảng đổi: 1 dm = 10 cm; 1 m = 10 dm = 100 cm; 1 km = 1 000 m. Chỉ cộng, trừ khi cùng đơn vị đo. |
| `toan_b56` | HK2 | `NEW_KNOWLEDGE` | Bài 56: Giới thiệu tiền Việt Nam | Nhìn kỹ số chữ số 0 trên tờ tiền để không nhầm 100 đồng với 1 000 đồng; cộng dồn mệnh giá để tính tổng. |
| `toan_b57` | HK2 | `EXPERIENCE_ACTIVITY` | Bài 57: Thực hành và trải nghiệm đo độ dài | Đặt thước thẳng sát dọc theo cạnh vật, một đầu vật trùng vạch số 0 rồi đọc vạch ở đầu kia. |
| `toan_b58` | HK2 | `PRACTICE` | Bài 58: Luyện tập chung | Đếm số khoảng cách giữa các cọc (số khoảng = số cọc - 1), không nhầm số cọc với độ dài đoạn thẳng. |
| `toan_b59` | HK2 | `NEW_KNOWLEDGE` | Bài 59: Phép cộng (không nhớ) trong phạm vi 1 000 | Căn thẳng từ hàng đơn vị sang trái; cộng lần lượt từng cột đơn vị → chục → trăm. |
| `toan_b60` | HK2 | `NEW_KNOWLEDGE` | Bài 60: Phép cộng (có nhớ) trong phạm vi 1 000 | Đặt tính thẳng cột, cộng từ phải sang trái; cột nào có tổng >= 10 thì viết chữ số đơn vị và nhớ 1 sang cột liền trước. |
| `toan_b61` | HK2 | `NEW_KNOWLEDGE` | Bài 61: Phép trừ (không nhớ) trong phạm vi 1 000 | Đặt thẳng cột từ hàng đơn vị; với phép trừ số tròn trăm như 1 000 - 400, nhẩm 10 trăm - 4 trăm = 6 trăm = 600. |
| `toan_b62` | HK2 | `NEW_KNOWLEDGE` | Bài 62: Phép trừ (có nhớ) trong phạm vi 1 000 | Trừ từ phải sang trái; cột nào không trừ được thì mượn 1 ở hàng liền trước, nhớ trả 1 vào cột liền trước khi trừ tiếp. |
| `toan_b63` | HK2 | `PRACTICE` | Bài 63: Luyện tập chung | Luôn kiểm tra thẳng cột hàng đơn vị, nhìn kỹ dấu + hay - và thử lại bằng phép tính ngược. |
| `toan_b64` | HK2 | `NEW_KNOWLEDGE` | Bài 64: Thu thập, phân loại, kiểm đếm số liệu | Tổng số lượng tất cả các nhóm phải bằng đúng tổng số đồ vật ban đầu để tránh đếm sót hoặc đếm trùng. |
| `toan_b65` | HK2 | `NEW_KNOWLEDGE` | Bài 65: Biểu đồ tranh | Luôn xem chú thích mỗi hình ứng với mấy đơn vị trước khi đếm; muốn tìm số hình cần vẽ thêm, lấy số mục tiêu trừ số hình đã có. |
| `toan_b66` | HK2 | `NEW_KNOWLEDGE` | Bài 66: Chắc chắn, có thể, không thể | Kiểm tra hết mọi kết quả có thể xảy ra: đúng với mọi trường hợp → Chắc chắn; không trường hợp nào đúng → Không thể; có đúng có sai → Có thể. |
| `toan_b67` | HK2 | `EXPERIENCE_ACTIVITY` | Bài 67: Thực hành và trải nghiệm thu thập, phân loại, kiểm đếm số liệu | Kiểm tra tổng số lượt chọn bằng đúng số bạn được hỏi trước khi trả lời câu hỏi nhiều nhất, ít nhất. |
| `toan_b68` | HK2 | `REVIEW_TOPIC` | Bài 68: Ôn tập các số trong phạm vi 1 000 | Khi lập số có ba chữ số từ 3 thẻ có thẻ 0, chữ số 0 không bao giờ được đứng ở hàng trăm. |
| `toan_b69` | HK2 | `REVIEW_TOPIC` | Bài 69: Ôn tập phép cộng, phép trừ trong phạm vi 100 | Số có một chữ số luôn thẳng cột hàng đơn vị; kiểm tra lại lượt nhớ/mượn sau khi tính xong. |
| `toan_b70` | HK2 | `REVIEW_TOPIC` | Bài 70: Ôn tập phép cộng, phép trừ trong phạm vi 1 000 | Đặt thẳng cột từ phải sang trái; mỗi phép cộng/trừ PV 1 000 ở Lớp 2 chỉ nhớ hoặc mượn tối đa 1 lượt. |
| `toan_b71` | HK2 | `REVIEW_TOPIC` | Bài 71: Ôn tập phép nhân, phép chia | Nhân 2, nhân 5 thì đọc giá trị 1 nhóm × số nhóm; chia đều hay chia nhóm đều kiểm tra lại bằng phép nhân ngược. |
| `toan_b72` | HK2 | `REVIEW_TOPIC` | Bài 72: Ôn tập hình học | Biết độ dài đường gấp khúc ABCD và phần BCD, muốn tìm đoạn AB ta lấy tổng độ dài ABCD trừ đi BCD. |
| `toan_b73` | HK2 | `REVIEW_TOPIC` | Bài 73: Ôn tập đo lường | Kiểm tra đơn vị trước khi cộng trừ; nếu khác đơn vị độ dài liền kề (như dm và cm) phải đổi về cùng một đơn vị trước. |
| `toan_b74` | HK2 | `REVIEW_TOPIC` | Bài 74: Ôn tập kiểm đếm số liệu và lựa chọn khả năng | Khi lấy cùng lúc 2 quả từ hộp có 2 quả xanh và 1 quả đỏ, luôn có ít nhất 1 quả xanh (Chắc chắn) và không thể lấy được 2 quả đỏ (Không thể). |
| `toan_b75` | HK2 | `FINAL_EXAM` | Bài 75: Ôn tập chung | Đọc hết đề bài, kiểm tra phân loại phép tính, kiểm chứng lại phép cộng/trừ có nhớ và kiểm tra đơn vị đáp số trước khi nộp bài. |

*(Toàn bộ mục tiêu học tập, bài tiên quyết, tóm tắt chi tiết và ví dụ mẫu từng bước của cả 75 bài nằm đầy đủ trong `03_Schemas_Va_Du_Lieu_JSON/kntt_g2_progression_profiles.json` và tab `01_75_Bai_Va_Pedagogy` của tệp Excel.)*

---

## Phần 4. Đánh giá bảng kiểm toán `KIDLEARN_TOAN2_DEEP_AUDIT_QA_QC_AND_SYSTEM_LOCKS_V1`

### 4.1. Các điểm mạnh đã kiểm chứng trên nhánh `be-hoc` (`b284a74`)

- **Kỷ luật Git & Hash-Lock CI xuất sắc:** Chỉ giữ đúng 2 nhánh sống (`be-hoc` tách biệt `data-lessons`, đã dọn 231/233 nhánh rác, cấm gộp chéo), phân vùng rõ 4 lớp Hash-Lock (Layer A, D2, Visual, TTS) và chia lộ trình PR 1 (0 Hash-Lock) → PR 2 (View UX) → PR 3 (Hash-Lock có chủ đích).
- **Đóng dứt điểm 4 lỗi ảo chỉ tồn tại trên LAB (`LAB-01` đến `LAB-04`):** Có bằng chứng `grep` và số dòng mã nguồn rõ ràng, tránh vá nhầm phần đã ổn (`cdn.jsdelivr.net@sha`, `D9` đã truyền đủ `visualIntent/countUnit/exactQuantity`, `D10` không còn `wordHost`).
- **Bắt trúng lỗi thực địa P0/P1:** `D1` thiếu 18 class CSS `.g74t1-*` (P0), `D3` thiếu shuffle cột phải, `D5` lộ góc `±90°` vượt Lớp 2, `D6` dùng HTML5 Drag & Drop kém mượt trên mobile/iPad, `D8` lộ chuỗi tọa độ pixel `s.rulerZero`.
- **Phát hiện chính xác sai lệch dữ liệu cũ `B01`–`B24`:** 5/24 bài thiếu authoring (`B19`–`B21`, `B23`–`B24`), `B01` lệch tiêu đề trên `data-lessons`, `B03` vượt chương trình, `B06` trùng `B07`, `B08` lệch sang hình học.

### 4.2. Năm lỗ hổng kiến trúc & Giải pháp đồng bộ đã chốt

| # | Hạng mục rủi ro | Mức độ | Hiện trạng trong bảng Audit | Hướng khắc phục đã tích hợp |
| :-: | :--- | :-: | :--- | :--- |
| 1 | **Thiếu lộ trình D1_MULTI_V1 & 28 widget mới** | **CAO** | Tab 01 và 04 nhìn D1 như một route đơn (65_D1_Type1.html) và chỉ lập kế hoạch tới PR 3. | Bổ sung PR 4A–4E độc lập hoàn toàn với 4 lớp Hash-Lock hiện hữu; dựng 89_D1_Multi_Registry.html và tách 28 widget mới thành 3 batch (4B, 4C, 4D). |
| 2 | **Lệch danh sách renderer D8B & quy ước mã D1..D10 vs D01..D12** | **TRUNG BÌNH** | Tab 01 giữ riêng D8B (79_D8B_View.html) cho bài kg, trong khi chuẩn KL_SPEC_V2.1 dùng thống nhất D8A cho cả kg và l. | Ánh xạ nội bộ trong 83_Visual_Orchestrator.html (D8A + đơn vị kg → 79_D8B_View.html); quy ước rõ D1..D10 là Route UI, D01..D12 là Nhóm dạng bài. |
| 3 | **Nguy cơ sửa tay từng bài lẻ B01–B24 trên data-lessons** | **CAO** | Tab 03 mới rà 24/75 bài và ghi hành động viết lại từng bài lẻ, rất dễ lệch đồng bộ với kho D01–D12. | Đóng băng sửa tay từng bài cũ; dùng audit_lessons_b01_b75.py + kntt_g2_progression_profiles.json sinh tự động đủ 75 bài rồi biên dịch qua lesson-compiler.cjs (PR 4E). |
| 4 | **Sót Shuffle D4, phụ thuộc D9 symbolValue & bẫy dấu ':' ở TTS** | **CAO** | Đã siết deterministic shuffle cho D3 nhưng chưa khóa shuffle D4 theo option.val; D9 thiếu symbolValue chờ PR 3; TTS đọc dấu ':' chung. | Bật Fisher-Yates theo option.val (D4) và shuffleStatements (D06); PICTOGRAPH_STUDIO_BOARD ở PR 4D gánh tỉ lệ 1:2, 1:5, 1:10 không cần chờ PR 3; TTS khóa ' : ' có khoảng trắng ưu tiên sau HH:MM. |
| 5 | **Khoảng trống snapshot/restore toàn cục & quản trị tiến độ** | **TRUNG BÌNH** | Mới kiểm tra snapshot/restore ở D1, D2 và lưu nháp data-ml-field ở D10. | Chuẩn hóa bộ StateSerializer thống nhất tại 19_KhongGianHocToan.html và 83_Visual_Orchestrator.html cho toàn bộ D1–D10. |

---

## Phần 5. Lộ trình cập nhật Tab 04 (`PR 1` → `PR 4E`) & Ánh xạ 37 Widget `D1_MULTI_V1`

### 5.1. Toàn bộ bảng khóa hệ thống & kế hoạch PR (`04_System_Locks_PR_Plan` — Đã cập nhật lên Google Sheets)

| Nhóm khóa / Đợt PR | Đối tượng áp dụng | Cơ chế khóa hiện tại | Quy tắc bắt buộc không lệch hướng | Trạng thái |
| :--- | :--- | :--- | :--- | :-: |
| **Git Architecture** | Kho Nguyennth19/new-lop-2 | Chỉ giữ đúng 2 nhánh sống: be-hoc (Default branch, b284a74) và data-lessons (518b458); đã dọn 231/233 nhánh; backup bundle 165.48 MB verified | Cấm gộp data-lessons vào be-hoc; mọi sửa code đi qua PR nhỏ tách từ origin/be-hoc; tạo Ruleset chặn xóa & force-push cho data-lessons | `DONE_CLEANUP` |
| **Hash-Lock CI (Layer A)** | MayChu.gs, 26_ChamCauHoiToan.html, 43_CSS_ThanhPhanBaiToan.html, qa/be-hoc-lop-a/refs/* | be-hoc-layer-a-no-deploy.yml khóa cứng git hash-object + allowlist A/M + grep data-ml-speak-theory ở 19_ | Không sửa tệp hash-lock trừ khi có PR chủ đích cập nhật đồng bộ hash + test | `ACTIVE_LOCK` |
| **Hash-Lock CI (D2)** | 47_D2V12_Core.html, 48_D2V12_View.html | be-hoc-d2-v12-no-deploy.yml, be-hoc-d2-auto-no-deploy.yml, be-hoc-d2-gas.yml | Chỉ đụng tại PR 3 sau khi duyệt phương án cập nhật hash đồng bộ | `ACTIVE_LOCK` |
| **Hash-Lock CI (Visual)** | 53_Geometry_Core.html, 54_Tangram_V12.html, 55_Pictograph_Core.html | be-hoc-visual-no-deploy.yml | Chỉ đụng tại PR 3 sau khi duyệt phương án cập nhật hash đồng bộ | `ACTIVE_LOCK` |
| **Hash-Lock CI (TTS)** | 44_G75_NormalizerToanV2.html | be-hoc-tts-v2-no-deploy.yml | Chỉ đụng tại PR 3 sau khi duyệt phương án cập nhật hash đồng bộ | `ACTIVE_LOCK` |
| **PR 1 (0 Hash-Lock)** | 82_CSS_OrchestratorModules.html, 83_Visual_Orchestrator.html, 19_KhongGianHocToan.html, tools/lesson-compiler.cjs | Toàn bộ tệp đã nằm trong allowlist M sẵn có | Bổ sung CSS D1 (.g74t1-*); thêm deterministic shuffle D3; rà định tuyến D5/D6/D8 và lưu nháp D10 | `NEXT_STEP` |
| **PR 2 (View UX)** | 65_D1_Type1.html, 70_D5_View.html, 72_D6_View.html, 76_D8_View.html + allowlist M | Mở rộng allowlist M có kiểm soát (xác minh không bị hash-lock ở workflow phụ) | Gỡ t1_split1 + thêm keydown D1; bỏ số độ ±90° D5; Pointer Events D6; đổi tọa độ pixel sang cm ở D8 | `PLANNED` |
| **PR 3 (Hash-Lock có chủ đích)** | 47_/48_ (D2), 54_ (Tangram), 55_ (Pictograph), 45_ (TTS) | Cập nhật đồng bộ hash trong workflow + chạy đủ bộ kiểm thử Chromium/unit | Bổ sung restore/isRestoring + nhãn mượn D2; cờ ASSESSMENT D5; symbolValue D9; segments() TTS | `PLANNED` |
| **Hard Gate V2.5 (Data Lock)** | tools/kiem-duyet-du-lieu-bai-hoc.cjs + data-lessons | Khóa tiêu đề khớp 01_Bai_hoc; khóa trần phép tính (allow_carry/borrow); cấm nối cặp 1-1 & icon lặp; cho phép SVG hình học | Chạy bắt buộc trước mọi lệnh xuat-ban-bai-hoc.cjs --push; viết lại chuẩn Chủ đề 1 (B01-B06, B08) | `PLANNED` |
| **Hash-Lock CI (KL_SPEC_V2.1 & Manifest Gate)** | schemas/specs/d01..d12_spec.json, global_grade2_guardrails.json, lessons_b01_b75_manifest.json, tools/audit_lessons_b01_b75.py | Bổ sung workflow CI kiểm định độc lập (validate_kl_spec_v2_1.py --strict-warnings + audit_lessons_b01_b75.py --strict), không chạm Hash-Lock Layer A/D2/Visual/TTS | Khóa cứng Zero-Leak, 28/28 widget_ownership_registry, 75/75 bài KNTT, cấm dấu ':' trần trong TTS, xuất tự động e04Approved (D5/D9) sang visual_renderer_policy_json[] | `PLANNED_CI` |
| **PR 4A (D1_MULTI_V1 Core Registry & Shell Bridge)** | 83_Visual_Orchestrator.html, 82_CSS_OrchestratorModules.html, tools/lesson-compiler.cjs, 89_D1_Multi_Registry.html (allowlist A/M) | Không đụng tệp Hash-Lock; mở allowlist A có kiểm soát cho module registry mới | Dựng bộ nạp schema D1_MULTI_V1 (carrier pictograph), xác nhận đủ 9 widget lõi REUSE_D1, nối bàn phím #mlDock dùng chung, thống nhất snapshot/restore toàn cục, map D8A↔D8B (kg/l), bật Fisher-Yates theo option.val (D4) & shuffleStatements | `PLANNED_PR4` |
| **PR 4B (D1_MULTI_V1 Batch 1 — 9 Widget Số học & Trắc nghiệm D02–D07)** | 90_D1_Widgets_Math_Quiz.html (allowlist A), 82_CSS_OrchestratorModules.html, 89_D1_Multi_Registry.html | Tách file mới hoàn toàn khỏi 4 lớp Hash-Lock hiện hữu; kiểm thử Chromium 390px + Desktop | Triển khai 9 template D02–D07 (ORDER_SEQUENCE_BOARD, STATEMENT_CHIP_LIST, VERTICAL_AUDIT_BOARD, STEP_EXPR_BOARD, COMPONENT_TABLE_BOARD, RELATION_DIAGRAM_BOARD, TF_STATEMENT_MATRIX, MULTI_SELECT_QUIZ_BOARD, COLOR_CLASSIFY_BOARD); dùng chung lưới Đ/S và #mlDock | `PLANNED_PR4` |
| **PR 4C (D1_MULTI_V1 Batch 2 — 10 Widget Hình học & Đo lường D08–D09)** | 91_D1_Widgets_Geom_Measure.html (allowlist A), 82_CSS_OrchestratorModules.html, 89_D1_Multi_Registry.html | Độc lập hoàn toàn với 53_/54_ (Tangram Hash-Lock); chỉ tương tác SVG/Canvas nội bộ D1 | Triển khai 5 widget D08 và 5 widget D09; giữ đường gấp khúc hở, không số đo góc Lớp 3, lịch dương hợp lệ (cấm 30-31/2, 31/4), tiền VN tối đa 1 000 đồng, tách rạch ròi D08_25 (cầu gấp khúc) ↔ D09_07 (cầu thẳng) | `PLANNED_PR4` |
| **PR 4D (D1_MULTI_V1 Batch 3 — 9 Widget Thống kê, Lời văn & Tư duy D10–D12)** | 92_D1_Widgets_Stat_Word_Logic.html (allowlist A), 82_CSS_OrchestratorModules.html, 89_D1_Multi_Registry.html | Độc lập với 55_Pictograph_Core.html (Hash-Lock); PICTOGRAPH_STUDIO_BOARD gánh trực tiếp tỉ lệ 1:1, 1:2, 1:5, 1:10 không chờ PR 3 D9 | Triển khai 3 widget D10, 2 widget D11, 4 widget D12; khóa biểu đồ tranh usesHalfIcon===false, xác suất đúng 3 nhãn (Chắc chắn/Có thể/Không thể), lời văn D11 tối đa 1 bước tính, giữ D12_16 độc quyền Cân voi Bài 73 | `PLANNED_PR4` |
| **PR 4E (data-lessons Cutover B01–B75)** | Nhánh data-lessons, tools/lesson-compiler.cjs, lessons_b01_b75_manifest.json, kntt_g2_progression_profiles.json | Khóa nhánh data-lessons tách biệt be-hoc (cấm gộp chéo); đóng băng sửa tay từng bài lẻ B01–B24 | Biên dịch đồng bộ trọn bộ 75 bài toan_b01–toan_b75 từ 12 tệp Final D01–D12 + manifest đã qua audit_lessons_b01_b75.py --strict; kiểm thử hồi quy 100% 629 test vectors (PASS + FAIL + error_hooks) | `PLANNED_PR4` |

### 5.2. Ánh xạ 28 Widget `NEW_D1_WIDGET` (`05_Mapping_28_Widgets_D1` — Đã tạo trên Google Sheets)

| STT | Nhóm | `Template_ID` | Đợt PR | Kiểu tương tác | `#mlDock` | Phạm vi biến thể & Component lõi | Cổng nghiệm thu Gate |
| :-: | :-: | :--- | :-: | :--- | :-: | :--- | :--- |
| 1 | `D02` | `ORDER_SEQUENCE_BOARD` | **PR 4B** | `tap_numeric_slot` | `TRUE` | Dãy số liên tiếp, bảng liền trước/sau 3 cột, bất đẳng thức điền chữ số ẩn (263 < 2?3) | Chấm ROW_MAP & UNORDERED_SET; lưu nháp từng ô; mobile 390px không tràn |
| 2 | `D02` | `STATEMENT_CHIP_LIST` | **PR 4B** | `tap_choice` | `FALSE` | Xét Đ/S & chọn từ khóa quan hệ trên tia số; dùng chung lõi UI nút Đ/S với TF_STATEMENT_MATRIX | Nút chạm >= 44px; không tràn mobile 390px; lưu nháp trạng thái chọn |
| 3 | `D03` | `VERTICAL_AUDIT_BOARD` | **PR 4B** | `tap_numeric_slot` | `TRUE` | Gánh D03_17..19: chọn đặt tính thẳng cột, xét Đ/S đặt dọc (bottomAlignOffset), tìm & sửa lỗi cột dọc | Vẽ chính xác phép đặt lệch cột có chủ đích; không lộ đáp án thẻ sai |
| 4 | `D04` | `STEP_EXPR_BOARD` | **PR 4B** | `tap_numeric_slot` | `TRUE` | Tách số qua 10, biểu thức 2 dấu trái sang phải, liên hệ Nhân–Chia bảng 2 & 5, chuỗi mũi tên xuôi 2 bước | Cấm dấu ngoặc (...) & trộn ×/: với +/-; thứ tự khóa ROW_MAP chuẩn |
| 5 | `D05` | `COMPONENT_TABLE_BOARD` | **PR 4B** | `tap_numeric_slot` | `TRUE` | Gánh D05_02..06: bảng Số hạng–Tổng, SBT–ST–Hiệu, Thừa số–Tích, SBC–SC–Thương & lập phép tính từ thẻ vai trò | Chấm ROW_MAP; đồng bộ mã ô data.blanks[] với đáp án & error_hooks |
| 6 | `D05` | `RELATION_DIAGRAM_BOARD` | **PR 4B** | `tap_numeric_slot` | `TRUE` | Gánh D05_17..22: mũi tên xuôi/ngược, 2 nhánh song song, tách-gộp phần–tổng, tháp số 3 tầng 1 chiều | Tách ranh giới tháp 3 tầng tuyến tính với D12_04; lưu nháp đủ các ô |
| 7 | `D06` | `TF_STATEMENT_MATRIX` | **PR 4B** | `tap_choice` | `FALSE` | Gánh D06_13..20, D06_24: ma trận 3–6 mệnh đề Đ/S đa mạch (kèm ảnh/bảng); dùng chung lõi UI với STATEMENT_CHIP_LIST | Bắt buộc bật shuffleStatements: true + ánh xạ đáp án/hook theo statement.id gốc |
| 8 | `D06` | `MULTI_SELECT_QUIZ_BOARD` | **PR 4B** | `tap_choice` | `FALSE` | Gánh D06_21..22: chọn 1 hoặc nhiều nhân vật nói đúng (UNORDERED_SET) & cụm luyện đề Phần I (ROW_MAP) | Hỗ trợ cả chọn nhiều lẫn cụm 4–6 câu liên tiếp; lưu nháp đủ câu |
| 9 | `D07` | `COLOR_CLASSIFY_BOARD` | **PR 4B** | `tap_choice` | `FALSE` | Tô màu phân loại 1–3 màu (tính chất số, khoảng kẹp, cực trị, phép tính đúng, Color-by-Number, bóng đèn tổng cặp) | Kèm họa tiết phân biệt khi in đen trắng A4 (bwPattern); mã NONE cho ô trắng |
| 10 | `D08` | `GEOM_LINE_POINT_CANVAS` | **PR 4C** | `tap_choice` | `FALSE` | Gánh D08_01, D08_02, D08_27: phân loại đường thẳng/cong/đoạn thẳng, bộ 3 điểm thẳng hàng, trồng cây giao điểm | SVG responsive giữ đúng độ thẳng hàng trên mọi tỉ lệ màn hình |
| 11 | `D08` | `SHAPE_COUNTING_BOARD` | **PR 4C** | `tap_numeric_slot` | `TRUE` | Gánh D08_05..08, D08_24: chạm tô sáng mảnh để đếm đoạn thẳng, tam giác, tứ giác ghép, khối lập phương xếp tầng & nhân bản khối | Hỗ trợ chạm highlight từng mảnh giúp đếm không sót; hỗ trợ ca 0 tứ giác đơn (B75) |
| 12 | `D08` | `POLYLINE_LAB_CANVAS` | **PR 4C** | `tap_numeric_slot` | `TRUE` | Gánh D08_10..13, D08_25: tính độ dài đường gấp khúc hở, so sánh 2 đường, đổi 1 bước đơn vị liền kề, cầu gỗ 3 nhịp đếm khoảng cọc | Bắt buộc đường gấp khúc hở (isOpen===true), cấm khép kín thành chu vi |
| 13 | `D08` | `GEOM_PATTERN_SEQUENCE` | **PR 4C** | `tap_choice` | `TRUE` | Gánh D08_14..16, D08_26: quy luật lặp hình phẳng/khối 3D chu kỳ 3–4, quy luật tăng trưởng tam giác, lưới 3×3 hình phẳng | Giữ nhãn chuẩn 'lưới 3×3' để không đụng guardrail bảng nhân |
| 14 | `D08` | `GEOM_CONSTRUCT_TRANSFORM` | **PR 4C** | `tap_choice` | `TRUE` | Gánh D08_17..18, D08_20..21: gấp/cắt/ghép hình phẳng, kẻ 1 đường chia tứ giác–tam giác, xếp tháp khối đứng vững | Không hiển thị số đo góc độ (±90°); không đặt khối cầu ở tầng đáy |
| 15 | `D09` | `BALANCE_SCALE_SOLVER` | **PR 4C** | `tap_numeric_slot / tap_choice` | `TRUE` | Đọc cân đĩa thăng bằng, cân bắc cầu 2–3 vật, xếp hạng cân nặng bảng số liệu (kg), bài toán đong lít (l) | Tách sạch Cân voi Bài 73 sang D12_16; hỗ trợ cả ô số lẫn chọn tên đối tượng |
| 16 | `D09` | `LENGTH_MEASURE_LAB` | **PR 4C** | `tap_numeric_slot / tap_choice` | `TRUE` | Đo độ dài bằng thước lệch vạch 0, đổi đơn vị cm/dm/m/km, đoạn cầu thẳng FENCEPOST_GAPS_M (post_count <= 11), tuyến đường 2026 | Không lộ tọa độ pixel; khóa đúng ranh giới với D08_25; địa danh chuẩn 2026 |
| 17 | `D09` | `CLOCK_SCHEDULE_BOARD` | **PR 4C** | `tap_numeric_slot / tap_choice` | `TRUE` | Đọc & quay kim đồng hồ mốc {00, 15, 30} phút, chuyển đổi 12h ↔ 24h, mốc thời gian biểu & sớm/đúng/muộn giờ | Cấm phút lẻ & giờ kém Lớp 3; TTS ưu tiên :00, :15, :30 trước ' : ' |
| 18 | `D09` | `CALENDAR_MONTH_EXPLORER` | **PR 4C** | `tap_numeric_slot / tap_choice` | `TRUE` | Lưới tờ lịch tháng, tra thứ–ngày, bước nhảy ±7 ngày, chuyển qua cuối tháng (30/31 → 1), khoảng ngày liên tiếp | Luôn khóa số ngày hợp lệ theo dương lịch (cấm 30-31/2, 31/4, số âm) |
| 19 | `D09` | `VND_WALLET_COUNTER` | **PR 4C** | `tap_numeric_slot / tap_choice` | `TRUE` | Nhận diện, kiểm đếm, xếp thứ tự và cộng/so sánh ví tiền Việt Nam (100, 200, 500, 1 000 đồng), kiểm tra đủ tiền mua đồ | Khóa cứng mệnh giá <= 1 000 đồng; không dùng 2 000 / 5 000 đồng |
| 20 | `D10` | `TALLY_COUNT_BOARD` | **PR 4D** | `tap_numeric_slot` | `TRUE` | Gánh D10_02..05: kiểm đếm tranh hỗn hợp, vạch kiểm bó 5 (5q + r), khai thác bảng số liệu cố định & phiếu khảo sát tổ | Tổng các nhóm phải khớp tổng nguồn (sum === expected_total) |
| 21 | `D10` | `PICTOGRAPH_STUDIO_BOARD` | **PR 4D** | `tap_numeric_slot` | `TRUE` | Gánh D10_07, D10_10..12, D10_19: biểu đồ tranh tỉ lệ 1:1, 1:2, 1:5, 1:10 & túi 10 + lẻ, vẽ thêm biểu tượng, quy trình 4 bước, kiểm toán lệch cột | Cấm nửa hình (usesHalfIcon===false); chạy độc lập không phụ thuộc PR 3 D9 |
| 22 | `D10` | `PROBABILITY_EXPERIMENT_LAB` | **PR 4D** | `tap_choice` | `FALSE` | Gánh D10_14, D10_16..18, D10_20: rút 1 vật từ 3 hộp song song, rút 2 vật Dirichlet, chia có ràng buộc, hoàn thiện câu & bài toán ngược chọn hộp | Khóa cố định đúng 3 nhãn Chắc chắn / Có thể / Không thể; cấm phân số xác suất |
| 23 | `D11` | `WORD_SEMANTIC_ROLE_LAB` | **PR 4D** | `tap_choice / word_chips` | `FALSE` | Phân tích cấu trúc bài toán có lời văn (ghép câu lời giải, chọn phép tính tương ứng tình huống, phát hiện bẫy từ khóa ngược nhiều/ít hơn) | Khóa cứng bài toán lời văn 1 bước tính; đồng bộ data-ml-field |
| 24 | `D11` | `WORD_MULTIMODAL_STUDIO` | **PR 4D** | `tap_numeric_slot / word_chips` | `TRUE` | Khai thác tóm tắt sơ đồ/bảng số liệu quãng đường (D11_20..21), điền hoàn thiện tóm tắt & tự đặt đề toán từ tóm tắt | Lưu nháp đủ các ô khi đổi câu; kiểm tra đơn vị đáp số bắt buộc |
| 25 | `D12` | `REVERSE_PUZZLE_BOARD` | **PR 4D** | `tap_numeric_slot` | `TRUE` | Bài toán ngược 2 bước (cộng/trừ & nhân/chia bảng 2–5), điền dấu +/- (D12_03), cầu tháp 4 đáy 2 chiều & tam giác tổng cạnh (D12_04) | Không trộn ×/: sau +/- sai thứ tự ưu tiên; khóa thương nguyên trong bảng 2, 5 |
| 26 | `D12` | `COMBO_SWAP_BOARD` | **PR 4D** | `tap_choice / tap_numeric_slot` | `TRUE` | Chọn 3 thẻ lập 4 phép tính (D12_06), ghép cặp áo–quần/bắt tay (D12_07), đổi chỗ 1 cặp giữa 2 nhóm cân bằng tổng (D12_08) | Tách rạch ròi D12_08 (cân bằng 2 nhóm) với D02_26 (sắp xếp 1 dãy) |
| 27 | `D12` | `MAZE_MAGIC_MATCH_LAB` | **PR 4D** | `path_stepper / tap_numeric_slot` | `TRUE` | Mê cung cộng tổng tránh ngõ cụt (D12_10), lưới ma phương 3×3 (D12_12), di chuyển 1 que tính sửa phép tính/biến đổi hình (D12_13) | Khóa tối đa 1 lượt nhớ ở PV 1 000; giao điểm ma phương nhất quán 100% |
| 28 | `D12` | `LOGIC_RIDDLE_STUDIO` | **PR 4D** | `tap_choice / tap_numeric_slot` | `TRUE` | Bài toán xếp hàng/cưa gỗ n - 1 (D12_14), suy luận loại trừ 3–4 đối tượng & bắc cầu (D12_15), dãy quy luật tăng bước/Fibonacci (D12_17), đố vui tư duy | Nghiệm duy nhất đã qua solver_spec; cấm từ khóa Lớp 3+ (Dirichlet, hệ phương trình) |

### 5.3. Đối chiếu 9 Widget lõi `REUSE_D1` (Kiểm thử hồi quy trong PR 4A)

| STT | `Template_ID` | Nhóm chính | Đợt kiểm thử | Chức năng chính | Trạng thái |
| :-: | :--- | :-: | :-: | :--- | :-: |
| 1 | `DIGIT_CARD_TRAY` | D01, D12 | PR 4A | Khay ghép thẻ số (chống số 0 đứng đầu, LIST_NUMBERS & OPTIMIZE_TWO_NUMBER_SUM) | `VERIFY_PR4A` |
| 2 | `HUNDRED_CHART_GRID` | D01 | PR 4A | Mảnh cắt bảng 1–100 (chữ thập, chữ L, quy luật ±1 / ±10) | `VERIFY_PR4A` |
| 3 | `VISUAL_CLUSTER_EST` | D01 | PR 4A | Ước lượng theo cụm/tầng (COUNT_TENS, ESTIMATE_AND_COUNT, SCALED_LAYER, REVERSE_CHOICE) | `VERIFY_PR4A` |
| 4 | `NUMBER_LINE_SLOTS` | D02 | PR 4A | Tia số điền trực tiếp nhiều ô ? dưới vạch (bước nhảy, lọc khoảng/cấu tạo hàng) | `VERIFY_PR4A` |
| 5 | `BASE_TEN_CANVAS` | D01 | PR 4A | Mô hình khối nghìn/tấm trăm/thanh chục/ô rời 2 chiều & ký hiệu quy ước SYMBOL_KEY | `VERIFY_PR4A` |
| 6 | `EXPANDED_BUILDER` | D01 | PR 4A | Khai triển tổng trăm–chục–đơn vị (EXPAND_SLOTS, COMPOSE_SUM, COMPARE_SUM) | `VERIFY_PR4A` |
| 7 | `PLACE_VALUE_BOARD` | D01 | PR 4A | Bảng cấu tạo số đa cột (Trăm/Chục/Đơn vị/Viết số/Đọc số ghép thẻ chữ WORDS_VI) | `VERIFY_PR4A` |
| 8 | `PACKAGING_SCENE` | D01 | PR 4A | Đóng gói thập phân 100–10–1 hai chiều (TOTAL_TO_PACKAGES, PACKAGES_TO_TOTAL) | `VERIFY_PR4A` |
| 9 | `CLUE_MAZE_STEPPER` | D01, D02, D07, D08, D12 | PR 4A | Mê cung chỉ dẫn từng chặng (cấu tạo số, so sánh, kết quả phép tính, khối 3D, chuỗi chặng) | `VERIFY_PR4A` |

### 5.4. Ba quy tắc kiến trúc bắt buộc trước khi mở PR 4

1. **Quy ước định danh 2 tầng:** `D1`..`D10` (1 chữ số + `D8A`/`D8B`) là **Route UI (`be-hoc`)**; `D01`..`D12` (2 chữ số) là **Nhóm dạng bài đặc tả (`KL_SPEC_V2.1`)**. Riêng `D8B` giữ ánh xạ nội bộ tại `83_Visual_Orchestrator.html` (`D8A` + đơn vị `kg` → `79_D8B_View.html`).
2. **Tái sử dụng 5 component nguyên tử (giảm ~60% khối lượng code PR 4B–4D):** (1) Lưới ô nhập số nối `#mlDock`, (2) Lưới nút Đ/S & `tap_choice` có `shuffleStatements`, (3) Khung SVG hình học/đo lường responsive, (4) Khung bảng kiểm đếm & biểu đồ tranh, (5) `StateSerializer` thống nhất cho `snapshot/restore`.
3. **Cổng nghiệm thu 4 điều kiện cho mỗi widget PR 4B/4C/4D:** (1) 0 đụng tệp Hash-Lock, (2) sạch giao diện mobile `390px` + desktop với vùng chạm `>= 44px`, (3) lưu/khôi phục nguyên trạng khi chuyển câu/LV, (4) pass 100% `test_vectors` (PASS + FAIL + `expected_hook`) của nhóm biến thể mà widget gánh.

