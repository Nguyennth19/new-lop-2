# BIÊN BẢN NGHIỆM THU PILOT (B02, B07, B15) & QUY CHUẨN MỞ RỘNG B01–B24

- **Ngày nghiệm thu:** 2026-12-20
- **Trạng thái trực quan & chấm điểm:** ĐẠT CHUẨN 100% (`toan_b02`, `toan_b07`, `toan_b15`)
- **Commit dữ liệu (`data-lessons`):** `toan_b02` (`c1c3951`), `toan_b07` (`c22e3df`), `toan_b15` (`44132c5`)
- **Commit mã nguồn (`feat/pilot-authoring-b02-b07-b15`):** `4d139d2` (UI SVG/WebP) + `da3836f` (Server grading + UI sync + CI modify allowlist)

## 1. Các lỗi gốc đã xử lý dứt điểm
1. **Lỗi mã hóa tiếng Việt (`?`):** Sửa sạch 100% chuỗi trong `questions`, `sections`, `svg_template.spec.caption`; chốt quy tắc ghi file `.cjs` UTF-8 dùng `\uXXXX` escape + quét đệ quy toàn dự án (`totalBad = 0`).
2. **Khung SVG lặp & cắt góc / khung vuông dư trên `D3–D9`:** Vá `19_KhongGianHocToan.html` không tạo khung `.ml-svg` trái khi câu tương tác đã có `<svg>` đầy đủ cho `83_Visual_Orchestrator.html` vẽ ở `.kl-svg-preview`; giữ `viewBox` gốc cho SVG trên `D1`/`D10`.
3. **Bố cục hình `D10` và ưu tiên kho 288 WebP:** Vá `83_Visual_Orchestrator.html` không ép `FLAT/*.svg` thành banner ngang; đổi toàn bộ `D10`, `D3`, `D6`, `D9` sang ưu tiên kho 288 WebP (`KL_...`) gọn trái–phải.
4. **Lỗi chấm điểm Zero-Leak (`0 điểm` / `X` dù chọn đúng):** Bổ sung `tdLayBanDoDapAn_` trong `TienDoHocTap.gs` (không chạm `KhoBaiHoc.gs` bị hash-lock) và nối `KL_APPLY_SERVER_GRADE` giữa `39_DongBoTienDo.html` và `19_KhongGianHocToan.html`.
5. **CI Allowlist:** Cập nhật `.github/workflows/be-hoc-layer-a-no-deploy.yml` cho phép sửa (`M`) trong `du-lieu/*` và `tools/*`.

## 2. Quy chuẩn bắt buộc cho Đợt 1 (`B16–B18`), Đợt 2 (`B11–B14`), Đợt 3 (`B01, B03–B06, B08–B10, B19, B23–B24`)
- Luôn ưu tiên ảnh kho 288 WebP (`KL_...`) từ `59_Visual_Public_Assets.html`.
- Mỗi bài 23–25 câu (`LV1=8..9`, `LV2=7..9`, `LV3=7..8`), mỗi cấp độ có `section_id` riêng biệt.
- Phủ đều biến thể hiển thị: `D1`, `D2`, `D3 MIXED` (ảnh–chữ), `D4` (Đúng/Sai, Chọn nhiều đáp án, SVG), `D6` (`ORDER` & `SORT` kèm ảnh), `D7`, `D8A`/`D8B`, `D9 ASSET`, `D10` WebP.
- Bám sát phạm vi kiến thức SGK Toán 2 KNTT (không vượt phạm vi phép tính có nhớ trước B19).
