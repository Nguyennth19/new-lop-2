# BLUEPRINT THI CÔNG ĐỢT 2: LÝ THUYẾT TRỰC QUAN TOÁN 2 (B25 – B36)

## 1. Phạm vi & Ranh giới cứng (CẤM VI PHẠM)
- **CHỈ ĐƯỢC SỬA DUY NHẤT 1 TỆP:** `21_LyThuyetToan.html`.
- **CẤM ĐỤNG CÁC TỆP KHÓA HASH:** `19_KhongGianHocToan.html`, `41_HienThiCauHoiToan.html`, `43_CSS_ThanhPhanBaiToan.html`, `GiaoDien.html`, `MayChu.gs`, `26_ChamCauHoiToan.html`, `34_HinhAnhDungChung.html`.
- **GIỮ NGUYÊN 100% B01–B24** và hàm demo gốc `renderLyThuyetBai20_`. Tuyệt đối không xóa, rút gọn hay đổi hành vi các bài đã xong.
- **CẤM DÙNG `raw.githubusercontent.com`** trong `21_LyThuyetToan.html`. Mọi ảnh WebP phải dùng `cdn.jsdelivr.net` từ danh sách đã xác minh bên dưới và có fallback `onerror`.
- **CHUẨN TƯƠNG TÁC:** Dùng 100% nút bấm / chạm (`data-ml-tv-act="..."`) kết nối qua bộ lắng nghe click sẵn có của `21_LyThuyetToan.html` (KHÔNG viết drag-and-drop chuột phức tạp dễ lỗi trong iframe Apps Script).
- **CHUẨN PHONG CÁCH & TTS:** Giữ cấu trúc `.ml-theory-head` + `<ol>` (2–3 ý ngắn lấy đúng từ `docs/specs/toan_b01_b75_master.json`, có `<strong>` nhấn từ khóa), khung trực quan sáng gọn nằm trong `#mathFullScreen`, cập nhật lời kết luận ngắn vào `#mlTheoryStatus`. Không lộ đáp án trước khi bấm.

## 2. Ảnh WebP kho đã xác minh cho Đợt 2 (thêm vào `TV_REPO_ASSETS`)
- THUOC: https://cdn.jsdelivr.net/gh/Nguyennth19/new-lop-2@653bfbc73002a188dcea0b714247b84cc28a4fed/hinh-anh/webp-g7/v1/WEBP/SH03/KL-SH03-04.webp
- O_TO: https://cdn.jsdelivr.net/gh/Nguyennth19/new-lop-2@653bfbc73002a188dcea0b714247b84cc28a4fed/hinh-anh/webp-g7/v1/WEBP/SH04/KL-SH04-04.webp
- CA_DONG: https://cdn.jsdelivr.net/gh/Nguyennth19/new-lop-2@653bfbc73002a188dcea0b714247b84cc28a4fed/hinh-anh/webp-g7/v1/WEBP/M05/KL-M05-09.webp
- CHAI_NUOC: https://cdn.jsdelivr.net/gh/Nguyennth19/new-lop-2@653bfbc73002a188dcea0b714247b84cc28a4fed/hinh-anh/webp-g7/v1/WEBP/SH12/KL-SH12-08.webp
- BANH_KEM: https://cdn.jsdelivr.net/gh/Nguyennth19/new-lop-2@653bfbc73002a188dcea0b714247b84cc28a4fed/hinh-anh/webp-g7/v1/WEBP/SH02/KL-SH02-11.webp
- CHAR_ROBOT_WAVE: https://cdn.jsdelivr.net/gh/Nguyennth19/new-lop-2@d780609bd93cf8dbdf20f77aebfea9c89b9d85e7/hinh-anh/nhan-vat-drive/v1/robot/KL2_ROBOT_02_WAVE_v1.webp
- CHAR_GIRL_STAND: https://cdn.jsdelivr.net/gh/Nguyennth19/new-lop-2@d780609bd93cf8dbdf20f77aebfea9c89b9d85e7/hinh-anh/nhan-vat-drive/v1/girl/home/KL2_GIRL_HOME_01_STAND_v1.webp
- CHAR_BOY_STAND: https://cdn.jsdelivr.net/gh/Nguyennth19/new-lop-2@d780609bd93cf8dbdf20f77aebfea9c89b9d85e7/hinh-anh/nhan-vat-drive/v1/boy/home/KL2_BOY_HOME_01_STAND_v1.webp

## 3. Hai hàm dựng học cụ dùng chung BẮT BUỘC viết chuẩn toán học
### A. `tvClockSvg_(hour, minute, opts)` (dùng cho B29, B31)
- ViewBox `0 0 180 180`, tâm `(90, 90)`, bán kính mặt đồng hồ `78`, 12 số đặt bằng lượng giác `Math.sin / Math.cos`.
- Công thức góc chuẩn (0 độ là 12 giờ, quay cùng chiều kim đồng hồ):
  - `minDeg = minute * 6`
  - `hourDeg = (hour % 12) * 30 + minute * 0.5`
- Kim giờ ngắn & dày (`#0f172a`), kim phút dài & màu xanh/đỏ nổi bật (`#2563eb`), chấm tâm tròn.
- Phải hiển thị rõ giờ `5:00` (150/0), `5:15` (157.5/90), `5:30` (165/180), `13:30` (45/180), `14:00` (60/0), `14:15` (67.5/90).

### B. `tvCalendarHtml_(cfg)` (dùng cho B30, B32)
- Bảng/lưới 7 cột tiêu đề: `T2`, `T3`, `T4`, `T5`, `T6`, `T7`, `CN`.
- **B30 (Tháng 11):** `days = 30`, `startCol = 0` (Ngày 1 là Thứ Hai) -> Ngày `20` nằm cột `5` (Thứ Bảy).
- **B32 (Tháng 8):** `days = 31`, `startCol = 0` (Ngày 1 là Thứ Hai) -> Ngày `2` (T3), `13` (T7), `21` (CN), `30` (T3).
- Khi bấm chọn ngày: tô sáng ô ngày, tô sáng tiêu đề Thứ ở đầu cột và highlight dọc cả cột để bé nhìn dóng thẳng từ ngày lên Thứ.

## 4. Chi tiết tương tác 12 bài (khớp `docs/specs/toan_b01_b75_master.json`)
- **toan_b25:** Bảng có 3 điểm A, B, C (B và C rời nhau). Nút `b25-connect` ("Đặt thước & nối B – C"): hiện thước SVG áp sát B–C, vẽ đoạn thẳng màu vàng + nhãn `Đoạn thẳng BC`; nút `b25-line` kiểm tra 3 điểm thẳng hàng.
- **toan_b26:** Đường gấp khúc MNPQ (`MN = 2 cm`, `NP = 5 cm`, `PQ = 3 cm`). Nút `b26-straight` ("Kéo thẳng đường gấp khúc"): duỗi 3 đoạn nối tiếp nhau trên thước SVG đúng vạch `10 cm` kèm `2 + 5 + 3 = 10 cm`; thêm 1 dòng thẻ minh họa nhanh 2 hình tứ giác (4 cạnh).
- **toan_b27:** Tờ giấy hình chữ nhật SVG có đường nét đứt chéo 45 độ. Nút `b27-cut` ("Cắt theo nếp gấp"): tách thành 2 hình riêng có nhãn `Hình vuông` và `Hình chữ nhật nhỏ`.
- **toan_b28:** Đường thẳng chứa `M, N, P` thẳng hàng. 3 nút bấm `b28-seg` (data-seg="MN" / "NP" / "MP") + nút xem lại: bấm từng nút bật sáng dải màu riêng (MN đỏ, NP xanh lá, MP vàng) và bộ đếm nhảy `0/3 -> 3/3` ("Có 3 đoạn thẳng là MN, NP và MP").
- **toan_b29:** Mặt đồng hồ `tvClockSvg_` bắt đầu ở `5:00` (điện tử `05:00`). 3 nút `b29-time` (`5:00`, `5:15`, `5:30`): bấm `5:15` kim dài quay tới số 3, điện tử hiện `05:15` ("5 giờ 15 phút"); bấm `5:30` kim dài tới số 6, kim ngắn giữa 5 và 6, hiện `05:30` ("5 giờ 30 phút").
- **toan_b30:** Tờ lịch Tháng 11 (`tvCalendarHtml_`). Nút `b30-day20` ("Xem ngày 20 tháng 11") + cho bấm trực tiếp ô ngày `data-ml-tv-act="b30-pick"`: khoanh đỏ ngày 20 và dóng cột phát sáng `Thứ Bảy`.
- **toan_b31:** Đồng hồ lớp học `14:00` + 3 thẻ nhân vật dùng ảnh kho WebP (`CHAR_BOY_STAND` cho Việt 13:30 & Nam 14:00, `CHAR_GIRL_STAND` cho Mai 14:15). Bấm từng bạn (`b31-pick`): bấm Mai hiện rõ `14 giờ 15 phút muộn hơn 14 giờ -> Mai đi học muộn`.
- **toan_b32:** Tờ lịch Tháng 8 (`tvCalendarHtml_`) + ảnh `CHAR_ROBOT_WAVE` + 4 nút địa danh (`b32-trip`: Tây Nguyên 2/8, Huế 13/8, Chợ nổi Năm Căn 21/8, Mù Cang Chải 30/8). Bấm Chợ nổi Năm Căn khoanh tròn ngày `21` và sáng cột `Chủ nhật`.
- **toan_b33:** Chiếc ô tô dùng ảnh WebP `O_TO` gắn biển `72 − 45 = ?` và 5 ô đỗ xe bấm được (`27, 43, 50, 30, 53`, `b33-park`) + nút gợi ý tự lăn vào ô 27. Chọn đúng `27` xe hiện trong ô 27 kèm `72 − 45 = 27`.
- **toan_b34:** Đoạn thẳng nối tiếp `AB` và `BC` chưa có số đo. Nút `b34-measure` ("Đặt thước kẻ đo"): hiện thước SVG áp sát đo được `AB = 6 cm`, `BC = 4 cm` và `AC = 6 + 4 = 10 cm`.
- **toan_b35:** Thùng gỗ `15 l` và 4 can rỗng bấm chọn được (`10 l`, `5 l`, `3 l`, `2 l`, `b35-can`) + nút `b35-auto` ("Rót đầy 15 l: 10 + 3 + 2"). Khi chọn đúng 3 can `10 l, 3 l, 2 l` mực nước dâng đầy và hiện `10 l + 3 l + 2 l = 15 l`.
- **toan_b36:** Bản đồ SVG 2 ngả đường đến bánh kem (`BANH_KEM`): `ABC = 90 cm` và `MNPQ = 97 cm`. Nút `b36-race` ("Kiến chạy đua"): kiến di chuyển theo đường `ABC` về bánh kem trước, hiện nhãn `90 cm < 97 cm -> Đường ABC ngắn hơn`.

## 5. Cổng kiểm duyệt BẮT BUỘC chạy trước khi báo hoàn thành
```powershell
node tools/kiem-duyet-ly-thuyet-b01-b36.cjs
node tools/kiem-duyet-lo-trinh-dong.cjs
node qa/p1-4/test_p1_4_b_final_source_lock.cjs
node qa/be-hoc-tts-v2/tts-v2.test.cjs
git --no-pager diff --stat
```
