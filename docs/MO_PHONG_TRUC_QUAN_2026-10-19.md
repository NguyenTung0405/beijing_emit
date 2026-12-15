# Tương tác trực quan tại /lab — 19/10/2026

Áp dụng cách phản hồi trực tiếp của bản tham khảo Gemini vào giao diện E-MIT hiện có. Phạm vi thay đổi là `web/academy.js`, `web/app.js`, `web/simulation-view.js`, `web/index.html` và `web/styles.css`.

## Cách thử

1. Mở `http://127.0.0.1:8880/lab`, giữ kịch bản 02 mặc định.
2. Bấm **Lượt tiếp**: đồng hồ tới 20:24 rồi phát ở 60×; A02 tiến tới mốc CTOT 20:30 đã được Python cấp. Phát, tạm dừng và thanh tua dùng chung đồng hồ.
3. Kéo **Năng lực K1** từ 3 xuống 2. Giao diện hủy hiệu lực kết quả cũ, tự gọi Python rồi đồng bộ radar, quota, đồ thị, bảng chuyến và chi phí. Thanh trượt vẫn hiện khi đang chờ hoặc nhập số chưa hợp lệ.
4. Bấm mã chuyến trên radar, danh sách hoặc bảng: cùng mã được chọn, hiện ETOT–CTOT trên đồ thị và timeline. Bấm một kỳ trên đồ thị để tua tới kỳ đó; bấm chú giải để ẩn/hiện từng lớp.

## Giới hạn trình bày

- Tàu bay có đúng mã từ kết quả backend. Vị trí là minh họa trong cửa sổ sáu phút trước CTOT đã dùng trước đây; không suy ra quỹ đạo hay giờ vào phân khu.
- Không tạo tàu bay chạy vòng. Chuyến hoàn tất tại CTOT; chỉ thao tác tua hoặc phát lại của người dùng mới quay đồng hồ về trước.
- Quota, CTOT, chi phí và sổ kỳ đều lấy từ cùng kết quả Python. Đồ thị giữ cả tồn đầu và cuối kỳ; không thay số chuyến được lập lịch bằng `min(nhu cầu, năng lực)`.
- Chọn phương án, chuyến, thời gian hoặc lớp đồ thị chỉ đổi góc xem. Sửa đầu vào mới gọi bộ giải.
- `model.py`, `solver.py`, `verifier.py`, `scenarios.py`, `teaching.py`, `server.py`, `launch.py` và toàn bộ tài sản `/story` giữ nguyên theo SHA-256 đầu lượt làm việc. Năm điểm tích hợp `/story` do người dùng khóa được kiểm tra riêng.
- Không sao chép số liệu hoặc thuật toán của bản Gemini. Các trường hợp E-MIT có chỉ tiêu kém hơn đối chứng, không có ứng viên hoặc dùng dữ liệu tổng hợp vẫn hiển thị đúng trạng thái.

## Chứng cứ

- `evidence/kinetic-2026-10-19/unittest.txt`: **94/94** kiểm thử đạt, gồm bộ `test_story_page`.
- `evidence/kinetic-2026-10-19/before/`: đầu vào, phản hồi Python, SHA và ảnh trước thay đổi.
- `evidence/kinetic-2026-10-19/after/browser-report.json`: nghiệm thu Edge, kết quả API thật, so sánh SHA và các điểm `/story` được khóa.
- `evidence/kinetic-2026-10-19/after/`: ảnh chuyển động ở phút 24, 27, 30; các trạng thái bất lợi; hai cỡ màn hình 1920×1080 và 1366×768.

Kịch bản 02 giữ nguyên: quota COR1=2, COR2=1; tổng chậm 146 phút, Cost=7592/15, L=8. Giảm năng lực xuống 2 với đủ năm chuyến cho quota 1/1, tổng chậm 191 phút và Cost=662,133333…; đây là kết quả tính mới cho đầu vào đã đổi.
