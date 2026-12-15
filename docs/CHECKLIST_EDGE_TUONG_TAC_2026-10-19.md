# Checklist Edge — mô phỏng E-MIT tương tác 19/10/2026

Người kiểm tra: __________  Ngày: __________  Edge: __________  Zoom: __________

Đánh dấu từng dòng sau thao tác thực tế. Các ô trống dành cho nghiệm thu người dùng; kết quả tự động và ảnh được ghi riêng trong biên bản. Kiểm cả 1920×1080 và 1366×768, phân biệt kích thước màn hình với viewport nội dung.

Đã kiểm bằng Edge 155.0.4283.45 headless: 18/18 luồng đạt, 18 POST thật, không lỗi trang/console, không cuộn ngang toàn trang ở hai viewport. Có 11 ảnh trong `evidence/interactive-2026-10-19/browser`. Các ô dưới đây vẫn để trống cho thao tác trực tiếp trên máy và màn hình trình chiếu; không đánh dấu thay người nghiệm thu.

## Khởi động và kể bài toán

- [ ] Mở `MO_WEB.cmd`; URL đúng server hiện hành, header v0.1.3-GVHD, console không có lỗi ứng dụng. Checklist này kiểm giao diện tại `/` hoặc `/lab`; nếu shortcut mở `/story`, dùng liên kết **Bản kỹ thuật** hoặc mở URL gốc cùng cổng.
- [ ] Tải S02 và đợi tự tính, không cần bấm nút. Có trạng thái đang tính rồi Đã kiểm chứng; vẫn có **Tính lại**.
- [ ] Thứ tự nội dung: bài toán → phân bổ/radar/hàng chờ → diễn biến theo kỳ → kết quả/đánh đổi. Các công cụ nhập thu gọn, không chiếm phần lớn radar.
- [ ] Tên tiếng Việt đọc trước ký hiệu; công thức render bằng MathML hoặc KaTeX; biểu đồ nền tối, nhãn đủ lớn trên máy chiếu.
- [ ] S02: năng lực bình thường 7, nhu cầu mới 5, năng lực áp dụng 3, thiếu hụt +2. Câu diễn giải tự động nói phân bổ 3 lượt giữa 2 hành lang và xử lý nhu cầu còn lại.
- [ ] Dải kiểm chứng ngắn gọn; mở chi tiết thấy SHA đầy đủ, thời gian tính và verifier. Khi đổi phương pháp vẫn dùng cùng inputSHA.

## S02: 5 chuyến, hai chuyến qua kỳ hồi phục

- [ ] Quota (2,1); Cost≈506,13; TD146; AF3; L8; J≈514,13. Ba phương pháp đồng hạng được nói rõ.
- [ ] Nhìn thấy hoặc truy cập trực tiếp đủ A01/A02/A03/B01/B02 qua radar và hàng chờ. Máy bay có mã đọc được; cả chuyến chưa tới ETOT đều có trạng thái rõ.
- [ ] Tua 20:01: A02, A03/B02 có trạng thái phân biệt đúng ETOT/CTOT. Chọn A02 hiện ETOT20:01, CTOT20:30, delay29, L, khách0/0, Cost≈100,53.
- [ ] Slot COR1=30 phút, MIT≥15 phút; COR2 slot60, MIT≥30. Nhãn không đánh đồng hai đại lượng.
- [ ] A03 và B02 có CTOT21:00 và nằm kỳ phục hồi. Radar, hàng chờ, dòng lịch, timeline và hồ sơ chọn cùng mã chuyến.
- [ ] Tua21:00: năng lực7, nhu cầu mới0, tồn đầu2, CTOT cả kỳ2, tồn cuối0. Không gọi Gap−7 là tồn đọng.
- [ ] Play/Pause/Reset/tua/nhảy mốc dùng lịch thực; 1×: 1 giây thật ≈1 giây mô phỏng. Không mô tả CTOT là thời điểm vào sector thực.

## Chỉnh trực tiếp và tự tính lại

- [ ] Số chuyến5→4: kết quả cũ mất hiệu lực ngay; sau debounce backend chạy mới. ID giữ A01/A02/B01/B02; loại A03. Radar/hàng chờ/lịch có đúng4 chuyến; quota(1,2), Cost≈305,07, TD88, L10.
- [ ] Trả preset gốc: tự tính lại đủ5 chuyến, Ct3, quota(2,1), số liệu S02 gốc.
- [ ] Chỉnh Ct3→2 từ S02 gốc: tự tính mới; quota(1,1), Cost≈662,13, TD191, L13, tồn cuối kỳ suy giảm3. CTOT A02=21:00, A03=21:15, B02=21:00.
- [ ] Từ S02 gốc, chỉ A02 loại L→H qua JSON/giao diện sẵn có: SHA thay, quota(3,0), Cost≈1933,15, TD196. Trả preset giữa các ca chỉnh để không cộng dồn thay đổi.
- [ ] Từ S02 gốc, chỉ A02 khách thường0→20: Cost≈989,47, TD146, quota(2,1). Chỉ khách quan trọng0→20: Cost1312,8, TD196, quota(3,0).
- [ ] Từ S02 gốc, chỉ A02 ETOT1→31 phút: Cost≈402,13, TD116; bảng đầu vào và hồ sơ kết quả cùng ETOT mới.
- [ ] Gõ `{` vào JSON: kết quả/trace/đối chứng cũ mất hiệu lực, không thay bằng0. Không gửi lặp request lỗi khi đang gõ.
- [ ] Nhập Ct6 cho S02 hoặc số chuyến vượt dữ liệu: báo không hợp lệ, không tự sửa về giá trị khác, không giữ kết quả cũ.
- [ ] Mở Network, khi request S06 đang chạy đổi sang S02 hoặc sửa đầu vào hai lần nhanh: response S06 không ghi đè S02; chỉ bản nháp mới nhất được áp dụng, không bắn nhiều solver cùng lúc.
- [ ] Bấm Tính lại trên đầu vào không đổi: vẫn có POST/api/run mới, thời gian tính mới, SHA giữ nguyên, nghiệm giữ nguyên.

## S03: ba pha thật và đánh đổi

- [ ] Tự tính: quota COR1=(3,3), COR2=(0,1); Cost13706,20; TD347; L6; J13712,20. Cost thấp hơn đối chứng nhưng TD lớn hơn237; không dùng phần trăm thắng cố định.
- [ ] Chọn A02, tua20:18 rồi đổi Rate: đồng hồ giữ20:18; CTOT A02 đổi20:20→20:30; bảng/radar/hồ sơ/timeline/đồ thị đều theo phương pháp mới.
- [ ] Pha1: SC7, Aw=(6,1), surrogate11998,20; bấm COR1(6) thấy Cost73223/15, COR2(1)21350/3 và chi phí từng chuyến.
- [ ] B01 pooled CTOT20:00 khác CTOT cuối21:00, giải thích được phần tăng Cost1708; không coi Cost pha1 là Cost cuối.
- [ ] Pha2: bước baffles thay bit/quota/lý do loại theo trace; pha3 chỉ ra đường đáp ứng tổng quota từng kỳ(3,4), có Cost/L/J. Đường xem thử không ghi đè nghiệm.
- [ ] Oracle toàn miền J≈13042,87, gap≈669,33 vẫn hiển thị; không tuyên bố E-MIT tối ưu toàn cục.

## S01, S05, S06 và đồng bộ kỳ

- [ ] S01: Cost0/TD0 nhưng J E-MIT10>Rate/Need*8; UI giữ kết quả này.
- [ ] S05: E-MIT không có ứng viên, không hiện Cost0 hoặc lịch đối chứng dưới nhãn E-MIT. Vẫn xem được lịch Rate/Need* và giải thích toàn miền có lịch khả thi.
- [ ] S06:184chuyến,4hành lang,6kỳ dữ liệu. Nhãn nguồn nói rõ flight-level synthetic tham chiếu số đếm Bảng4; không nói tái lập hoàn toàn paper.
- [ ] S06 kỳ1: Cn48,D56,Ct24,+32. Chọn kỳ3/22:00 trên biểu đồ: Cn48,D24,Ct48, tồn đầu56,CTOT48,tồn cuối32. Radar/timeline/thẻ/chi tiết hành lang cùng kỳ.
- [ ] Biểu đồ thể hiện demand,capacity,scheduled CTOT, tồn đầu/cuối kỳ và mốc Cn; phân biệt suy giảm/phục hồi. Chọn kỳ bằng chuột và bàn phím đều được.
- [ ] Quota thủ công là sandbox: S02(3,0) cho Cost≈679,47,L10,J≈689,47; nghiệm E-MIT vẫn(2,1). Sửa quota làm kết quả sandbox mất hiệu lực; quota sai tổng bị từ chối.

## Kích thước, offline và hồ sơ

- [ ] 1920×1080: chữ, mã chuyến, nhãn quota/slot/MIT đủ lớn; không đè/cắt; công cụ thu gọn mở được.
- [ ] 1366×768: không cuộn ngang toàn trang, radar/hàng chờ/nút tua vẫn dùng được; cuộn chi tiết có chủ đích, không che nút chính.
- [ ] Dùng Tab/Enter/Space với tab, máy bay, hàng chờ, nút kỳ, nút DP; focus rõ và không mắc kẹt.
- [ ] Ngắt Internet nhưng giữ loopback localhost rồi tải lại: tài nguyên local và tính Python vẫn chạy. Chế độ DevTools chặn cả localhost không tương đương offline Internet.
- [ ] Xuất JSON có scenario,SHA,run,verification,teaching và presentation hiện hành. Tải đầu vào JSON mới, tính lại và kiểm SHA.
- [ ] Chụp S02/S03/S05/S06 ở1920×1080, S02/S06 ở1366×768, kèm trạng thái sửa dữ liệu, radar/hàng chờ và ba pha. Lưu inputSHA,phương pháp,kỳ,giờ mô phỏng cùng ảnh.

Kết quả: Đạt____ Không đạt____ Chưa thử____

Lỗi/ảnh: ______________________________________________________________

Kết luận: [ ] Đủ trình diễn GVHD [ ] Cần sửa [ ] Chưa đủ bằng chứng.
