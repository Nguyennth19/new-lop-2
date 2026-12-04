# SỔ TAY KIẾN TRÚC & VẬN HÀNH CHUẨN — DỰ ÁN KIDLEARN LỚP 2 (`new-lop-2`)

## 1. Cấu trúc 2 kho tách bạch trên VS Code
- **`F:\Projects\new-lop-2` (Kho Code & Factory):** Nhánh chính bảo vệ là `be-hoc`. Mọi chỉnh sửa code đều phải đẩy PR bằng lệnh `npm run pr -- <commit> <ten-nhanh-pr>`.
- **`F:\Projects\new-lop-2-data` (Kho Dữ liệu Production):** Worktree nhánh `data-lessons`. Chỉ chứa `data/lessons/manifest.json` và các file `toan_bXX.json` chuẩn 30 cột `A:AD`.
- **`F:\Projects\_ARCHIVE_NEW_LOP_2` (Kho Lưu trữ ngoài repo):** Lưu toàn bộ script ad-hoc và thư mục cũ đã dọn (Zero Data Loss).

## 2. Cấu trúc Database Google Sheets (9 tab vận hành chuẩn 75 bài)
1. `01_Bai_hoc` (Mục lục 75 bài `toan_b1`..`toan_b75`, 18 cột `A:R` gồm `visual_renderer_policy_json`)
2. `02_Cap_do` (Cấu hình `LV1`/`LV2`/`LV3` từng bài)
3. `03_Nhom_bai` (Phân nhóm bài học tiếng Việt)
4. `04_Cau_hoi` (Kho câu hỏi khóa cứng đúng 30 cột `A:AD`)
5. `05_Cau_hinh` (Tham số thưởng sao và ngưỡng hoàn thành)
6. `90_Lan_lam_bai` | 7. `91_So_sao` | 8. `92_Ghi_chu_phu_huynh` | 9. `Log_HeThong` (Audit Trail)

## 3. Bộ lệnh chuẩn hàng ngày (Terminal hoặc VS Code `Ctrl+Shift+B`)
- Kiểm duyệt toàn hệ thống: `npm run audit`
- Xuất bản 1 bài học mới lên `data-lessons`: `npm run publish -- du-lieu/authoring/toan_bXX.authoring.json --push`
- Chạy Hard Gate V2.0 cho 1 file dữ liệu: `npm run gate -- ../new-lop-2-data/data/lessons/toan_bXX.json --ops=+,- --max=100`
- Tạo PR sạch vào nhánh `be-hoc`: `npm run pr -- <commit-sha> <ten-nhanh-pr>`
- Dọn kho bản sao ngoài repo (Dry-run mặc định): `npm run clean-outer`

## 4. Quy tắc bất biến (Zero-Repeat Guardrails)
- **22 file `[IMMUTABLE]`:** Không sửa trực tiếp các file ghim `git hash-object` trong CI; `.gitattributes` khóa `LF` 100%.
- **GAS V8 Global Scope:** `.claspignore` chặn 100% thư mục `tools/`, `qa/`, `du-lieu/`; hằng toàn cục `.gs` dùng `var`.
- **Cân đối & Biến thể (Hiến pháp V2.0):** Mỗi bài 24–28 câu biến thể mới 100% (không ghi nhãn `(SGK)`/`(VBT)`), không dạng nào vượt quá 35% tổng số câu; đặt tính dọc phép trừ dùng `vertical_puzzle` (`missing_digit`); ưu tiên ảnh 3 tầng (Kho 288 WebP / 46 Fluent trước SVG).
