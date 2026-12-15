# Hiểu mô hình và trình diễn E MIT Bắc Kinh

Website cho phép giải thích một chuỗi cụ thể: năng lực sector giảm → quota hành lang thay đổi → các slot được cấp theo lịch dự kiến → xuất hiện chậm chuyến và chi phí → kiểm tra lại bằng oracle độc lập. Hoạt ảnh giúp quan sát chuỗi đó; các con số nghiên cứu được tính từ solver, không lấy từ chuyển động máy bay.

## Quota slot MIT và CTOT

Quota K là số lượt được phép trong một kỳ. Với τ=60 phút, K=4 có 4 slot ở phút 0,15,30,45. Độ dài slot (8) là 15 phút. MIT (5) có phần ceil(τ/(2K))=ceil(7,5)=8 phút rồi lấy max với wake separation từ Table 2. Hai đại lượng này khác nhau. Trong miền đang hỗ trợ, slot RBS đủ rộng để đáp ứng MIT.

ETOT là giờ cất cánh dự kiến. CTOT là giờ cất cánh được cấp, bằng đầu một slot chưa dùng và không trước ETOT. Ví dụ ETOT 20:07, slot 20:00 đã trước ETOT nên chuyến được cấp 20:15, delay=8 phút. CTOT không có nghĩa tàu bay đã cắt biên phân khu vào 20:15.

Các kỳ dùng khoảng nửa mở: [20:00,21:00), [21:00,22:00). CTOT 21:00 được tính trong kỳ 2. Nếu K=0, kỳ đó không có slot và không chia cho 0.

## Ba pha có mục đích khác nhau

**Pha 1 DP:** cộng tổng năng lực của các kỳ suy giảm SC. Chọn số resource A_w cho từng hành lang để tổng bằng SC. Với mỗi A, slot nằm đều trên cả khối T_imb×τ, nên đây là chi phí surrogate. DP lưu chi phí prefix và đường backtrack. L chưa tham gia pha này.

**Pha 2 0–1 combination:** chia A_w cố định sang T_imb kỳ. Paper đặt T−1 baffles khác vị trí trong A+1 vị trí. N=3,T=3 cho 6 kết quả [0,1,2], [0,2,1], [1,1,1], [0,3,0], [1,2,0], [2,1,0]. Không tự thay thành 10 weak compositions.

**Pha 3 đường ngắn nhất/backtracking:** mỗi hành lang là một lớp node ứng viên. Chọn một node mỗi lớp, tổng quota theo từng kỳ phải bằng C_w. Trọng số là αCost+βL. Trạng thái giữ tổng quota đã dùng, cho phép cắt nhánh không thể đạt target và nhánh có cận chi phí kém incumbent. Đường kết quả có min objective trong tập node sau pha 1.

Tập này hạn chế vì A_w đã cố định và vì baffles không sinh mọi phân bổ khi có kỳ giữa bằng 0. Bởi vậy “đúng ba pha” không tự suy ra “tối ưu toàn cục”. Ca 01 minh họa DP đồng hạng cost chọn A_w khiến L lớn hơn phương án ngoài tập; ca 03 có gap objective dương. Giữ các ví dụ đó khi báo cáo sẽ giải thích rõ giới hạn phương pháp.

## Ví dụ từ đầu đến cuối với 5 chuyến

Chọn **02 Một kỳ, kiểm tra bằng tay**. τ=60, normal COR1=4, COR2=3, normal sector=7, suy giảm C_w=3. Tất cả là loại L với 0 khách, hệ số chi phí 208/giờ. COR1 có A01/A02/A03 tại phút 0/1/2; COR2 có B01/B02 tại phút 0/1.

Miền quota nghiêm ngặt (7): COR1≤3, COR2≤2. Tổng 3 có đúng ba phân bổ:

| Quota COR1/COR2 | TD phút | Cost = TD×208/60 | L gồm hồi phục | Objective α=β=1 |
|---|---:|---:|---:|---:|
| 1 / 2 | 161 | 558,1333 | 10 | 568,1333 |
| 2 / 1 | 146 | 506,1333 | 8 | 514,1333 |
| 3 / 0 | 196 | 679,4667 | 10 | 689,4667 |

T=1 nên pha 1 dùng đúng khoảng thời gian của kỳ; chọn A_w=[2,1]. Pha 2 mỗi hành lang có một node. Pha 3 có một đường và kiểm tra tổng 3.

COR1 K=2: slot phút 0,30; sau suy giảm K_n=4: slot 60,75,90,105. COR2 K=1: slot 0; sau suy giảm K_n=3: 60,80,100.

| Chuyến | ETOT phút | CTOT phút | Delay | Cost |
|---|---:|---:|---:|---:|
| A01 | 0 | 0 | 0 | 0 |
| A02 | 1 | 30 | 29 | 100,5333 |
| A03 | 2 | 60 | 58 | 201,0667 |
| B01 | 0 | 0 | 0 | 0 |
| B02 | 1 | 60 | 59 | 204,5333 |

TD=29+58+59=146, AF=3, AD=146/3=48,6667 phút/chuyến chậm. L=(4−2)²+(3−1)²=8. Cost=7592/15, objective=7712/15. Tồn cuối kỳ suy giảm: một chuyến ở mỗi hành lang. Kỳ tiếp theo cấp hết hai chuyến, T_rec=1, T_fc=2.

MIT bảo thủ COR1=max(15 phút,109/60)=15; COR2=max(30,109/60)=30. Slot COR1 vẫn là 30 và COR2 là 60. Các cặp L→L có wake 59 giây, đều thỏa.

Oracle toàn tập liệt kê đủ ba ma trận và xác nhận min objective 514,1333. Có thể nói đạt optimum **cho đầu vào này trong miền quota nguyên/RBS đã chốt**, không suy ra phương pháp luôn global optimum.

## Cách đọc bằng chứng

“Đạt” trong kiểm tra quota nghĩa là tổng quota/giới hạn đúng. “Đạt” trong chi phí nghĩa là oracle dựng lại lịch và đổi đơn vị đúng. “Đạt” trong pha 3 nghĩa là liệt kê các node ứng viên xác nhận lựa chọn min. “Chưa đủ chứng cứ” ở global oracle của ca Huang nghĩa là chưa liệt kê toàn tập 406.800 ma trận trong giới hạn hiện tại; các kiểm tra khả thi/chi phí/tập ứng viên vẫn có thể đạt.

Ca 05 có C_w=[0,0,0], N=0, T=3; không thể đặt 2 baffles khác vị trí trong 1 vị trí. E-MIT phải báo tập rỗng. Oracle quota đầy đủ vẫn có lịch [0,0,0] rồi normal phục hồi. Phân biệt “không có đường trong tập paper” với “toàn bộ bài toán bất khả thi”.

Hồi phục theo (4) là cân bằng số đếm; lịch RBS có slot bỏ trống nếu ETOT muộn. Một chuyến ETOT=59, K=1, slot duy nhất phút0 bị bỏ; count recovery=0 nhưng lịch phải chờ slot phút60 nên schedule recovery=1. Web công bố cả hai.

## Đối chứng và số liệu Huang

Rate giảm quota theo tỷ lệ C_w/C_n. Need trong web chia C_w theo tỷ lệ nhu cầu mới; đây là quy ước bổ sung vì công thức bản in β_need×K_n không bảo toàn tổng. Cả hai được làm tròn có chặn normal−1 và cùng RBS/Fctl/cost với E-MIT.

Cost thấp không bảo đảm TD, AF hoặc L thấp nhất. Hãy xem toàn bộ bảng đối chứng và đọc số thật. Khi ba phương án bằng nhau, nói bằng nhau. Chưa điều tiết với delay 0 mà vượt capacity không phải phương án khả thi để so hiệu quả.

Ca Huang giữ NOC, C_w và sáu hàng đếm Table 4. Chuyến chi tiết tổng hợp, α=β=1 nghiên cứu, Fctl là tất cả chuyến nhập. Vì không có ETOT/type/passengers gốc và code/rounding của tác giả, không thể xác nhận tái lập Cost/AF/TD/AD. Không nên đọc sai khác như lỗi thuật toán, cũng không chia thành từng nguyên nhân định lượng nếu chưa có dữ liệu.

## Trình diễn khoảng 8 phút

| Thời lượng | Thao tác | Điều cần giải thích |
|---|---|---|
| 0–1 phút | Mở ca 02, nguồn và input | Dữ liệu tổng hợp, quota/slot/MIT khác nhau |
| 1–3 phút | Tính; xem A02; phát, pause, tua qua 21:00 | ETOT 20:01→CTOT20:30, delay29; chuyển động là quy ước |
| 3–4 phút | Kiểm chứng, mở DP/phases và global oracle | Ba tầng chứng cứ; ca này toàn tập ba ma trận |
| 4–5 phút | JSON: tăng important của A02 từ0 lên20; tính lại | Kết quả mất hiệu lực trước khi tính; chi phí thay đổi thật |
| 5–6 phút | Chọn ca 03 rồi ca01 | Hồi phục/đánh đổi; phương pháp không luôn global optimum |
| 6–7 phút | Chọn Huang; tính; đối chiếu hai cột | Đúng số đếm 184 nhưng flight-level synthetic, không ép khớp bảng |
| 7–8 phút | Xuất JSON, mở ca05 nếu có thời gian | Reproducible trace; giới hạn tập ứng viên; TSN TMC giai đoạn sau |

## Câu hỏi GVHD có thể đặt

**Vì sao ba pha chưa chắc tối ưu toàn cục?** DP dùng mục tiêu cost surrogate và cố định A_w; tập baffles hạn chế. Oracle ca01/03 minh họa gap. Không sửa thuật toán để xóa gap.

**Bộ kiểm chứng có tự gọi lại solver không?** Không. `verifier.py` không import model/solver, tự dựng slot/hệ số và dùng liệt kê scalar/Cartesian/quota toàn tập. Nó kiểm chứng hiện thực trong hồ sơ đã chốt; chỗ mơ hồ của paper cần xác nhận nghiên cứu riêng.

**L đo tải kiểm soát viên như thế nào?** L là tổng bình phương thay đổi quota, proxy stability trong paper, chưa hiệu chuẩn bằng dữ liệu workload thực.

**Đơn vị chi phí có phải tiền Việt Nam không?** Không xác định tiền tệ; dùng đơn vị mô hình với hệ số mỗi giờ; delay phút phải chia60.

**Vì sao không khớp Bảng 5?** Chỉ có số đếm giờ, thiếu đầu vào chi tiết. Có thêm sai khác đã công bố về strict quota, L, rounding và Fctl. Chưa thể chứng minh từng nguyên nhân đóng góp bao nhiêu.

**Đã tái lập thuật toán của tác giả đến mức nào?** Hiện thực đúng khung DP, baffles Hình6 và đồ thị/backtracking theo hồ sơ phương trình đã chốt. Algorithm2 có lỗi in đã được đối chiếu bằng văn bản/Hình6; pha3 không có pseudocode đủ để xác nhận cùng codeC. Chưa tái lập nguyên bộ dữ liệu/kết quả.

**Năng lực sector dùng đơn vị gì?** Chuyến/kỳ; nếu τ=30 thì là chuyến/30phút, không gắn nhãn chuyến/giờ. NOC 16/12/15/5 chỉ áp dụng tham chiếu Huang τ60.

**Có mô phỏng bay thật không?** Không. Hoạt ảnh cùng lịch CTOT, tiến vào sơ đồ trong6phút hình ảnh; không có quỹ đạo4D, tốc độ thật, map thực hay dự báo xung đột.

**Có áp dụng sang TSN TMC ngay không?** Kiến trúc solver tách UI và địa bàn, nhưng TMC chưa triển khai. Cần nguồn AIP/AIRAC, luồng/điểm vào và miền năng lực có căn cứ trước khi ứng dụng.
