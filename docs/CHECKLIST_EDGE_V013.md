# Checklist nghiệm thu thủ công trên Edge — v0.1.3-GVHD

**Trạng thái khi bàn giao: CHƯA XÁC MINH TRỰC QUAN.** Computer Use đã bị hệ thống dừng; không thử lại công cụ hoặc dùng trình duyệt tự động khác để vượt hạn chế. Kiểm thử DOM giả lập + HTTP chỉ xác minh mã và luồng trạng thái, không kiểm tra layout, hitbox, CSS, focus thực, tải tệp hay console Edge. Không có ảnh v0.1.3 mới được xác nhận.

Người kiểm tra: __________  Ngày: __________  Edge phiên bản: __________

Màn hình vật lý: __________  Zoom: __________  Viewport nội dung nếu biết: __________

Đánh dấu **Đạt / Không đạt / Chưa thử** từng dòng. Ghi lỗi và chụp ảnh tại dòng không đạt. Chưa đánh dấu sẵn bất kỳ dòng nào là đạt.

## Chuẩn bị

- [ ] Giải nén ZIP vào thư mục mới; giữ tên thư mục `beijing_emit`. Nhấp đúp `MO_WEB.cmd` trong đó. Hoặc dùng lối mở cùng tên ở workspace `code`.
- [ ] Địa chỉ trình duyệt trùng URL cửa sổ lệnh. Nếu server cũ đang chiếm8766, launcher chọn cổng khác; không mở nhầm tab cũ.
- [ ] Header ghi v0.1.3-GVHD. Ctrl+0 đưa zoom về100%. Ưu tiên1920×1080 và F11; ghi rõ viewport nếu thanh trình duyệt/taskbar làm thiếu chiều cao.
- [ ] Lặp lại các kiểm tra bố cục ở1366×768. Có thể cuộn trang/khối chi tiết có chủ đích, nhưng không cắt mất nút Tính, Play/Pause, legend hoặc các cột thiết yếu.

## S02: bài toán và lịch

- [ ] Chưa bấm Tính: Cn7, D5, Ct3, Gap+2; không hiện Cost/J của lần trước.
- [ ] Bấm Tính: quota COR1=2/COR2=1; Cost≈506,13; TD146; AF3; AD≈48,67; L8; J≈514,13. Ba phương pháp đồng hạng được nói rõ.
- [ ] Radar là sơ đồ hai hành lang; tàu bay có mã khi hover/chọn. Không ghi CTOT là giờ vào sector thực.
- [ ] Phát/tạm dừng/reset/tua đều phản hồi. 1× nghĩa1giây thực≈1giây mô phỏng, 15× nghĩa1giây thực≈15giây mô phỏng. Có thể tua gần chuyến cần xem để tránh chờ lâu.
- [ ] Tua21:00: Ct7, D mới0, tồn đầu2, CTOT cả kỳ2, tồn cuối0. Gap−7 không bị gọi là backlog.
- [ ] Chọn A02 ở bảng hoặc máy bay, timeline/hồ sơ/mã chọn nhất quán. Nhảy tới CTOT chuyến chọn đúng giờ.

## Chọn chuyến, năng lực và trạng thái cũ

- [ ] Giảm số chuyến5→4: ID giữ/loại được liệt kê, dữ liệu JSON thay đổi; radar/kết quả/đối chứng/trace cũ mất hiệu lực ngay. Tính lại có SHA mới.
- [ ] Mở chọn riêng hành lang/kỳ; đổi số một nhóm. Tổng số chuyến và ETOT/type/pax của từng chuyến giữ nguyên đúng danh sách hiển thị.
- [ ] Trả preset gốc khôi phục đủ5 chuyến, năng lực3 và kết quả S02 gốc.
- [ ] Đổi năng lực3→2: thẻ Ct và Gap cập nhật trước tính, Cost/CTOT/J chưa được coi là mới. Tính lại backend chạy theo JSON đã sửa.
- [ ] Nhập năng lực6 cho S02: backend báo vượt miền Σ(Kn−1)=5, không âm thầm sửa6 thành5 hoặc giữ kết quả cũ.
- [ ] Nhập `{` vào JSON: số xem trước chuyển thành—, không còn kết quả/trace cũ. Trả preset để phục hồi.
- [ ] Khi đang tính, sửa đầu vào: kết quả request cũ bị bỏ, cần chạy lại. Chưa có hash/kết quả cũ gắn với đầu vào mới.
- [ ] Đổi Khám phá ↔ Nghiên cứu: bộ chọn hiện/ẩn hợp lý, kết quả cùng đầu vào không bị thay số.

## S03: giải thích ba pha và đánh đổi

- [ ] Kết quả E-MIT quota COR1=(3,3), COR2=(0,1); Cost13706,20; TD347; AF7; L6; J13712,20.
- [ ] Tab Đối chứng cho thấy E-MIT có TD/AD cao hơn Rate/Need*. Đổi chỉ tiêu Cost/TD/AF/AD/L/J cập nhật thanh và đơn vị, không có tỷ lệ thắng cố định.
- [ ] Chọn A02, tua20:18, đổi Rate: đồng hồ giữ20:18; CTOT A02 đổi20:20→20:30, delay12→22phút.
- [ ] Tab DP: SC7, Aw=(6,1), surrogate11998,20. Bấm COR1,j6: cost chính xác73223/15; COR2,j1:21350/3. Có ETOT→CTOT pooled→delay→hệ số/giờ→Cost từng chuyến.
- [ ] Đọc rõ pooled CTOT khác lịch cuối; B01 trong surrogate tại20:00, lịch cuối tại21:00, thêm Cost1708. Không gọi11998,20 là Cost cuối.
- [ ] Baffles: thanh bước thay chuỗi bit/quota và lý do loại. COR1 chỉ(3,3) sau lọc; COR2 có(0,1)/(1,0).
- [ ] Pha3: đường solver chọn đúng tổng quota(3,4). Bấm đường khác để xem tổng sai(4,3); màu cam là phương án đang xem, không đổi nghiệm E-MIT.
- [ ] Oracle hiển thị J≈13042,87, gap≈669,33; không gọi E-MIT tối ưu toàn cục hoặc oracle là ILP Gurobi tác giả.

## S01, S05 và S06: giới hạn trung thực

- [ ] S01: Cost/TD đều0 nhưng J E-MIT10, Rate/Need*8; không che chỉ tiêu thua.
- [ ] S05: báo E-MIT không có ứng viên, không điền Cost0 hoặc lấy lịch đối chứng làm lịch E-MIT. Vẫn xem được Rate/Need* và trace/giới hạn.
- [ ] S06:184chuyến tổng hợp tham chiếu số đếm Bảng4; bốn hành lang; không nhận tái lập Bảng5.
- [ ] S06 kỳ đầu:48/56/24/+32. Tua22:00:48/24/48/−24, tồn đầu56, CTOT48, tồn cuối32.
- [ ] Bấm cột hoặc nút kỳ trên đồ thị: đồng hồ, thẻ kỳ và inspector cùng kỳ. Hover cho số/đơn vị; không bị tooltip che hoặc cắt.
- [ ] S06: L E-MIT282 cao hơn Rate118/Need*120; AD E-MIT≈44,75 cao hơn Rate≈44,71. Oracle lớn báo chưa đủ chứng cứ.

## Quota thủ công — sandbox riêng

- [ ] Trong Đối chứng mở sandbox, nạp quota phương pháp đang xem. Nhãn nói rõ đây là quota người dùng, không phải tối ưu E-MIT.
- [ ] S02 nhập(3,0), Đánh giá: Cost≈679,47; L10; J≈689,47; kiểm chứng pass và có lịch CTOT. Kết quả E-MIT tham chiếu vẫn(2,1).
- [ ] Sửa một quota: đầu ra sandbox biến mất và nút xuất khóa đến khi tính lại.
- [ ] Nhập(3,1): backend báo tổng quota khác Cw3. Nhập quota bằng Kn hoặc âm: báo vi phạm(7), không tự chuẩn hóa.
- [ ] Đổi đầu vào chính khi request sandbox đang chạy: không nhận kết quả sandbox cũ. Xuất sandbox có inputSHA/quotaSHA riêng.

## Tệp, offline, thao tác và hiển thị

- [ ] Xuất hồ sơ JSON có scenario, inputSHA, app_version, conventions, verification, teaching, presentation(mode/phương pháp/thời điểm). Nhập lại tệp **đầu vào** hoạt động; không dùng hồ sơ kết quả toàn bộ như đầu vào.
- [ ] Các link báo cáo/PDF local mở được. Số paper được tách khỏi kết quả synthetic hiện tại. Ma trận25điểm có cột diễn giải thận trọng Fctl/L/Algorithm1/pha3.
- [ ] Ngắt Internet rồi tải lại localhost: CSS, icon, chữ, radar và tính backend vẫn chạy; DOI ngoài mạng có thể không mở, không ảnh hưởng ứng dụng.
- [ ] Dùng Tab/Enter/Space: chọn tab, máy bay, nút kỳ và nút DP được; focus nhìn thấy. Kiểm tra các input số và range có nhãn.
- [ ] Mở DevTools Console: ghi lại lỗi nếu có và phân biệt lỗi ứng dụng với extension cài sẵn. Chưa có bằng chứng console Edge sạch.
- [ ] Chụp S02/S03/S05/S06 ở1920×1080; ít nhất S02/S06 ở1366×768; ảnh học/nghiên cứu, radar đứng/phát, DP/baffles/graph và lỗi input. Lưu cùng tên kịch bản, mode, kích thước, thời điểm.

## Kết luận do người kiểm tra điền

Số mục đã thử: ____  Đạt: ____  Không đạt: ____  Chưa thử: ____

Lỗi/ảnh cần gửi lại: _______________________________________________

Kết luận: [ ] Đủ trình diễn GVHD  [ ] Cần sửa thêm  [ ] Chưa đủ kiểm tra

Chỉ sau khi checklist và lỗi được xử lý mới nâng trạng thái từ **đạt kiểm thử tự động, chờ nghiệm thu Edge** thành nghiệm thu đầy đủ.
