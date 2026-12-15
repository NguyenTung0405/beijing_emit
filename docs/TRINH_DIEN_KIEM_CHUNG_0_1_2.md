# Trình diễn Bắc Kinh v0.1.2 — khoảng 10 phút

Chạy từ thư mục `code`: `python -m beijing_emit.server --port 8766`, mở http://127.0.0.1:8766. Màn hình ưu tiên 1920 × 1080, zoom trình duyệt 100%. Các kịch bản dưới đây là nguyên fixture v0.1.1; không thay ETOT, hành khách hoặc trọng số để tạo kết quả tốt hơn. Xem nguồn và quy ước ở `RA_SOAT_2026-10-15.md` trước khi diễn giải mô hình Huang.

## 1. Phép tính tay — chọn kịch bản 02 (4 phút)

τ=60 phút; hai hành lang có K_n=4 và3, C_n=7; suy giảm một kỳ C_w=3. Năm chuyến đều loại L, không hành khách; hệ số chi phí208 đơn vị/giờ. α=β=1. Mốc20:00 tương ứng phút0.

Pha1: SC=3; theo(7), A_1≤3 và A_2≤2. Chi phí surrogate khi A tăng:

| A | v_COR1(A) | v_COR2(A) |
|---:|---:|---:|
| 0 | 769,6 | 481,866667 |
| 1 | 457,6 | 204,533333 |
| 2 | 301,6 | 100,533333 |
| 3 | 197,6 | ngoài miền |

Ba phân bổ tổng3: (1,2) có558,133333; (2,1) có506,133333; (3,0) có679,466667. DP chọn A=(2,1). A=0 vẫn có chi phí vì chuyến chờ đến các kỳ bình thường; không được đặt v_i(0)=0.

Pha2: T=1 dùng quy ước [A], nên mỗi hành lang chỉ có một node: [2] và[1]. Đây là mở rộng cho trường hợp một kỳ đã công bố, không phải bằng chứng mọi T có đủ tổ hợp.

Slot(8): COR1 có0,30 trong kỳ suy giảm; COR2 có0. Sau phút60 trở lại slot15 và20 phút. Cấp slot đầu tiên chưa dùng≥ETOT, thứ tự ETOT rồi mã chuyến.

| Chuyến | ETOT phút | CTOT phút | Delay phút | Cost chính xác |
|---|---:|---:|---:|---:|
| A01 | 0 | 0 | 0 | 0 |
| A02 | 1 | 30 | 29 | 1508/15 ≈100,533333 |
| A03 | 2 | 60 | 58 | 3016/15 ≈201,066667 |
| B01 | 0 | 0 | 0 | 0 |
| B02 | 1 | 60 | 59 | 3068/15 ≈204,533333 |

Mỗi Cost = Delay/60×208. TD=29+58+59=146; AF=3; AD=146/3. Cost=7592/15≈506,133333. MIT(5) ở hai quota2 và1 là15 và30 phút (wake của L/L59giây nhỏ hơn); MIT khác slot30 và60 phút. Nếu dùng MIT bảo thủ hiển thị109giây thì kết quả max ở ca này vẫn15 và30.

L=(4−2)²+(3−1)²=8, gồm hồi phục theo cách hiểu đã chốt. Pha3 cộng trọng số node: COR1=301,6+4=305,6; COR2=3068/15+4=208,533333. Objective=7712/15≈514,133333. Quota tổng3 thỏa C_w. Tồn cuối kỳ1 là2 chuyến; kỳ2 sạch tồn, T_rec=1. Cả ba phương pháp cùng kết quả: đây là kiểm tra tính toán, không phải minh chứng ưu thế.

Thao tác: bấm Tính → tua24–25 phút → bấm A02 → đối chiếu CTOT20:30, delay29. Tua60 phút → xem A03/B02 đã được cấp lượt CTOT. Hoạt ảnh di chuyển trong6 phút hình ảnh trước CTOT; chưa có thời điểm thực tế vào sector trong mô hình.

## 2. Khác biệt và đánh đổi — chọn kịch bản 03 (2 phút)

Giữ nguyên10 chuyến và năng lực3→4. Không nhập dữ liệu mới.

| Chỉ tiêu | E-MIT | Rate-based | Need-based* |
|---|---:|---:|---:|
| Cost | 13706,2 | 20921,533333 | 20921,533333 |
| TD phút | 347 | 237 | 237 |
| AF | 7 | 8 | 8 |
| AD phút | 49,571429 | 29,625 | 29,625 |
| L | 6 | 6 | 6 |

E-MIT giảm chi phí nhưng tăng tổng chậm và chậm trung bình. Hai baseline trùng kết quả ở đầu vào này; không sửa đầu vào để tách chúng. Bảng trên màn hình đánh dấu TD/AD màu cam. Đổi Phương án để xem lịch khác; hồ sơ chuyến được cập nhật theo phương án hiện tại. Vào Kiểm chứng: oracle toàn tập cho gap669,333333; tối ưu trong tập ứng viên không đồng nghĩa tối ưu toàn tập.

Thử Phát → Tạm dừng (thời gian đứng yên) → tua → Reset. Nếu cần kiểm tra tính lại: ở kịch bản02 sửa riêng A02.etot từ1 thành10; kết quả cũ mất hiệu lực, tính lại TD137, Cost7124/15≈474,933333. Đây chỉ là phép thử thao tác, không lưu vào fixture/so sánh nghiên cứu. Chọn lại kịch bản gốc sau phép thử.

## 3. Tham chiếu Huang — chọn kịch bản 06 (3 phút)

184 chuyến tổng hợp: đúng số đếm Bảng4, nhưng ETOT đều trong giờ, H/M/L luân phiên và số khách theo quy tắc công khai. Không có dữ liệu cấp chuyến gốc, chưa biết Fctl gốc; toàn bộ chuyến nhập được coi là Fctl theo quy ước của chương trình.

| Chỉ tiêu | E-MIT tính mới | Rate tính mới | Need-based* tính mới | Ba pha paper Bảng5 |
|---|---:|---:|---:|---:|
| Cost | 930942,264648 | 940406,267685 | 940485,767090 | 1069118 |
| TD phút | 7339,25 | 7376,5 | 7391,25 | 4852 |
| AF | 164 | 165 | 164 | 118 |
| AD phút | 44,751524 | 44,706061 | 45,068598 | 41,1 |
| L | 282 | 118 | 120 | không công bố |

Giá trị không làm tròn ở JSON. Ba phương pháp tính mới khác nhau, E-MIT có Cost thấp nhất nhưng AD cao hơn Rate, L cao hơn cả hai. Phần Đối chiếu Huang có hai cột nguồn; các chênh lệch là mô tả giữa hai bộ đầu vào khác nhau, không được gọi là sai số tái lập. Không lấy phần trăm giảm chi phí paper làm kết luận của web.

Tua36 phút → chọn BJ1106: E-MIT CTOT37,5phút; Need-based* CTOT300/7≈42,857143phút. Thời điểm minh họa đi qua cổng vẫn là CTOT, không phải giờ vào sector. Kiểm chứng xác nhận optimum trong tập ứng viên; oracle toàn tập có406800 ma trận, vượt giới hạn50000 nên báo chưa đủ chứng cứ global optimum.

## 4. Khi GVHD hỏi về cơ sở (1 phút)

- (5) có ceiling theo ảnh phương trình; slot giữτ/K chính xác. (7) nghiêm ngặt dù Algorithm1 có≤. (12) cộng hồi phục theo§2.3; đây là diễn giải đã công bố, có khác biệt Table7.
- Algorithm2 giữ baffles khác vị trí và sáu phương án Hình6. Ca05 cho thấy tập ứng viên có thể rỗng dù ngoài tập có lịch khả thi. Không tự sửa pha1 hoặc mở rộng tập để che giới hạn.
- Need-based* là quy ước bổ sung C_w×tỷ lệ nhu cầu mới, làm tròn bảo toàn tổng có chặn. Trace vẫn giữ công thức Need in ở§6.2 để đối chiếu. Rate cũng có quy tắc làm tròn bổ sung.
- Verifier độc lập về mã, nhưng hai cách hiện thực vẫn có thể cùng hiểu sai đặc tả; ma trận nguồn/PDF và ví dụ tính tay là lớp kiểm tra bổ sung. L là proxy chưa hiệu chuẩn workload thực; các hệ số chi phí chưa xác nhận đơn vị tiền tệ.
- Bắc Kinh chạy cục bộ. Chưa triển khai Tân Sơn Nhất.
