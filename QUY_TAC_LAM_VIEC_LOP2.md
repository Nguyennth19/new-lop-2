# QUY TẮC LÀM VIỆC CHUẨN — DỰ ÁN LỚP 2 (`new-lop-2`)

## 1. Nguyên tắc bất biến bắt buộc tuân thủ
1. **Không bắt người dùng làm tay / copy-paste thủ công** nội dung file hay dữ liệu lên Google Sheet hoặc Google Apps Script Editor nếu có thể đưa lên repo / code / hàm đồng bộ.
2. **Mọi thay đổi code hoặc dữ liệu đều đi qua GitHub** (`feat/...` → PR vào `be-hoc` hoặc đẩy theo nhánh quy định) để người dùng **pull về GAS** (`DongBoGitHub.gs`) và **chạy hàm đồng bộ**.
3. **Không làm lộ đáp án / lời giải** trong phần đề bài, tóm tắt hay gợi ý trước khi học sinh nộp bài.
4. **Không giữ lại thành phần thử nghiệm/demo** (như `PHÒNG HÌNH – TEST`) trong giao diện bài học chính thức.
5. **Tôn trọng khóa nguồn & CI**: mọi file thêm/sửa đều phải khớp allowlist và blob hash khóa nguồn trước khi push.

## 2. Luồng vận hành chuẩn mỗi lần cập nhật
1. **Phía AI & máy cục bộ (`F:\Projects\new-lop-2`)**:
   - Tạo/cập nhật file trong repo (kể cả dữ liệu chuẩn cho Sheet).
   - Cập nhật allowlist (`A)` / `M)`) và blob hash khóa nguồn nếu có liên quan.
   - Chạy kiểm tra cú pháp / kiểm tra diff cục bộ.
   - Commit & `git push` lên GitHub.
2. **Phía người dùng (GAS & trình duyệt)**:
   - Kéo code từ GitHub về GAS qua cơ chế/hàm đồng bộ (`DongBoGitHub.gs`).
   - Chạy hàm đồng bộ dữ liệu / xóa cache trên GAS.
   - Tải lại trang (`Ctrl + F5`) để kiểm tra thực tế.

## 3. Cách đưa quy tắc này vào luồng trò chuyện để không tái diễn
- **Cách 1 (Trong repo)**: giữ file `QUY_TAC_LAM_VIEC_LOP2.md` ngay tại thư mục gốc `F:\Projects\new-lop-2\QUY_TAC_LAM_VIEC_LOP2.md` để mọi phiên làm việc với codebase đều đọc được.
- **Cách 2 (Đầu cuộc trò chuyện mới)**: dán nội dung file `QUY_TAC_LAM_VIEC_LOP2.md` (hoặc đính kèm file này) ngay ở tin nhắn mở đầu phiên chat mới để khóa cứng hành vi ngay từ lượt đầu.
- **Cách 3 (Nhắc ngắn gọn khi chuyển luồng)**: nếu thấy có dấu hiệu hướng dẫn làm thủ công, nhắc ngay: *"Tuân thủ `QUY_TAC_LAM_VIEC_LOP2.md`: đẩy lên GitHub để pull về GAS và chạy hàm đồng bộ."*
## 4. Bắt buộc áp dụng Hiến pháp Khóa Dữ liệu & Hard Gate trên VS Code
1. Mọi tác vụ tạo mới, chuẩn hóa hoặc biến thể dữ liệu bài học (`toan_bXX.json`) **BẮT BUỘC** đọc và tuân thủ đầy đủ **`QUY_TAC_KHOA_DU_LIEU_BAI_HOC_LOP2.md`** cùng **`QUY_DINH_HINH_ANH_VA_12_DANG_BAI.md`**.
2. Trước khi đồng bộ sang `F:/Projects/new-lop-2-data` (`data-lessons`) và push lên GitHub, **BẮT BUỘC** chạy kiểm duyệt tự động bằng VS Code Task hoặc lệnh:
   ```bash
   node tools/xuat-ban-bai-hoc.cjs du-lieu/authoring/toan_bXX.authoring.json
   node tools/kiem-duyet-du-lieu-bai-hoc.cjs ../new-lop-2-data/data/lessons/toan_bXX.json --ops=<phep-toan> --max=<gioi-han>
   ```
   Chỉ được phép push khi kết quả trả về **`[PASS]` (0 CRITICAL, 0 MAJOR)**.
3. Mọi lỗi mới phát sinh sau khi kiểm tra thực tế trên web phải được cập nhật ngược vào **Chương 8** của `QUY_TAC_KHOA_DU_LIEU_BAI_HOC_LOP2.md` và bổ sung rule tương ứng vào `tools/kiem-duyet-du-lieu-bai-hoc.cjs`.

---

## MA TRẬN NHÁNH & QUY TRÌNH GIT BẮT BUỘC (KHÓA CỨNG)

| Kho / Thư mục | Nhánh | Quyền đẩy (Push) | Quy trình bắt buộc |
| :--- | :--- | :--- | :--- |
| `F:/Projects/new-lop-2` | `be-hoc` | **CẤM push trực tiếp** (Branch Protection) | Bắt buộc dùng `node tools/push-pr-behoc.cjs <commit> <ten-nhanh-pr>` -> Mở PR trên GitHub -> Merge vào `be-hoc`. |
| `F:/Projects/new-lop-2` | `feat/*`, `fix/*` | Được phép push | Nhánh làm việc / nhánh tạo PR. Không được đổi nhánh bằng `git checkout` khi thư mục đang có file sửa dở; luôn dùng `git worktree`. |
| `F:/Projects/new-lop-2-data` | `data-lessons` | Được phép push trực tiếp | Chỉ push sau khi vượt qua `lesson-compiler.cjs`, `hard-gate-v2-gia-lap-giaodien.cjs` và `kiem-duyet-lo-trinh-dong.cjs` (0 lỗi). |

### Nguyên tắc chống lặp lỗi:
1. **Không bao giờ** sinh hoặc chạy lệnh `git push origin be-hoc` hay `git push origin HEAD:be-hoc`.
2. Mọi thay đổi dữ liệu học liệu đều phải chạy qua code để chuẩn hóa `manifest.json` (đủ `rawUrl`, `questionCount`, `question_count`, `version`, `sha256` khớp file thật, `updatedAt` camelCase).
3. Mọi thao tác đẩy code vào `be-hoc` đều phải đi qua `tools/push-pr-behoc.cjs` và được kiểm soát bởi Git hook cục bộ `.git/hooks/pre-push`.
4. Trước khi sửa file hệ thống hoặc đổi luồng ở phiên mới, chạy `node tools/preflight-check.cjs` để đối chiếu trạng thái thật của 2 kho.
