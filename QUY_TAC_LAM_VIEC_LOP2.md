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