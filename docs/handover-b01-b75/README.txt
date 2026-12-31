==============================================================================
KIDLEARN TOÁN LỚP 2 — HỒ SƠ BÀN GIAO BÀI HỌC B01–B75, AUDIT BE-HOC & PR 4
==============================================================================
Ngày đóng gói : 31/12/2026
Phiên bản     : KL_SPEC_V2.1 (V2.1.4) | KL_LESSON_MANIFEST_V1.0 | V1.1

CẤU TRÚC GÓI LƯU TRỮ & ĐỐI CHIẾU (12 tệp gồm README.txt):
------------------------------------------------------------------------------
  01_Bao_Cao_Chi_Tiet/Bao_Cao_Tong_Hop_B01_B75_va_Audit_PR4.md         |    52,907 B | sha256:673f007362ad8532
  01_Bao_Cao_Chi_Tiet/Bao_Cao_Tong_Hop_B01_B75_va_Audit_PR4.pdf        |   147,102 B | sha256:ea70abfb2004db0c
  02_Bang_Tinh_Doi_Chieu/KidLearn_Toan2_B01_B75_va_Audit_TongHop.xlsx  |    71,105 B | sha256:bcdb1182031b9694
  03_Schemas_Va_Du_Lieu_JSON/kntt_g2_progression_profiles.json         |   125,451 B | sha256:2fc16e06fce4baa1
  03_Schemas_Va_Du_Lieu_JSON/lesson_manifest.schema.json               |    16,308 B | sha256:2fd78aecc427ea84
  04_Cong_Cu_Kiem_Toan/audit_lessons_b01_b75.py                        |    41,525 B | sha256:b828a69879c9f7e0
  05_Du_Lieu_Goc_CSV_GoogleSheets/01_Audit_12_Routes_be_hoc.csv        |     7,351 B | sha256:e97cf3abb27df48e
  05_Du_Lieu_Goc_CSV_GoogleSheets/02_Dong_NA_LAB_Only.csv              |     1,186 B | sha256:95d3e2fb29a2572f
  05_Du_Lieu_Goc_CSV_GoogleSheets/03_Doi_Chieu_Data_B01_B24.csv        |     5,127 B | sha256:346701b71106b0f7
  05_Du_Lieu_Goc_CSV_GoogleSheets/04_System_Locks_PR_Plan.csv          |     6,086 B | sha256:1042d2e72f027cb3
  05_Du_Lieu_Goc_CSV_GoogleSheets/05_Mapping_28_Widgets_D1.csv         |    10,091 B | sha256:df38735e3df88849

HƯỚNG DẪN SỬ DỤNG NHANH:
------------------------------------------------------------------------------
1. Báo cáo đọc & trình bày (PDF / Markdown):
   - 01_Bao_Cao_Chi_Tiet/Bao_Cao_Tong_Hop_B01_B75_va_Audit_PR4.pdf (16 trang)
   - 01_Bao_Cao_Chi_Tiet/Bao_Cao_Tong_Hop_B01_B75_va_Audit_PR4.md

2. Bảng tính đối chiếu đa chiều (Excel .xlsx — 9 tab + Dashboard + Biểu đồ):
   - 02_Bang_Tinh_Doi_Chieu/KidLearn_Toan2_B01_B75_va_Audit_TongHop.xlsx

3. Chạy kiểm toán ngược 75 bài trên bộ 12 tệp d01_spec.json..d12_spec.json:
   python 04_Cong_Cu_Kiem_Toan/audit_lessons_b01_b75.py \
     --specs-dir <thu_muc_d01_d12> \
     --guardrails global_grade2_guardrails.json \
     --progression-profiles 03_Schemas_Va_Du_Lieu_JSON/kntt_g2_progression_profiles.json \
     --out-dir audit_lessons_out --emit-draft-manifest

