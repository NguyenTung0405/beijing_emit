# Hồ sơ phương pháp và ma trận truy vết E MIT Bắc Kinh

Phiên bản `equations-v1 / 0.1.1`, ngày 14/10/2026. Dự án này được viết mới trong `beijing_emit`, không import hoặc sao chép mã `emit_sim` cũ. Paper Huang et al. (2019), DOI [10.1155/2019/6059608](https://doi.org/10.1155/2019/6059608), là nguồn công thức. V3 xác định phạm vi Bắc Kinh trước; Brief xác định nghiệm thu. Các lựa chọn dưới đây đã được người dùng xác nhận trong cuộc trao đổi này.

## Phạm vi và tiêu chí qua mốc

| Giai đoạn | Sản phẩm và điều kiện nghiệm thu |
|---|---|
| 1 Đặc tả | Đọc đủ 14 trang; kiểm tra ảnh trang có công thức/thuật toán; ma trận nguồn, sai khác và fixtures công khai |
| 2 Solver | Slot/CTOT/cost chính xác; ba pha chạy từ dữ liệu hiện tại; trace DP/baffles/đường chọn; trạng thái bất khả thi và giới hạn tìm kiếm |
| 3 Kiểm chứng | Oracle riêng không import solver/model; bài toán nhỏ liệt kê toàn tập; kiểm thử cố ý sửa kết quả để oracle phát hiện lỗi |
| 4 Đối chứng | Rate và Need bổ sung cùng Fctl/RBS/miền quota; số đếm Bảng 4 giữ nguyên; số Bảng 5 tách khỏi lần chạy |
| 5 Web | Chỉnh JSON rồi tính lại; kết quả cũ mất hiệu lực; chuyển động theo CTOT; Play/Pause/Reset/scrub, bảng chuyến, trace và biểu đồ |
| 6 Báo cáo | Chạy unittest/API/UI thực tế; hồ sơ kết quả tái lập; hướng dẫn và ví dụ tính tay, kịch bản trình diễn, giới hạn rõ ràng |

Không gắn cố định một mốc với một ngày. Mốc qua thì chuyển ngay. TSN TMC chưa được lập trình trong phiên bản này.

## Ma trận công thức và thuật toán

| Nguồn paper | Nội dung và đơn vị | Hiện thực mới | Kiểm chứng / test |
|---|---|---|---|
| (1–3), §2.2, tr.3 | T_fc = T_imb + max T_rec^i; T_imb là số kỳ, τ phút/kỳ | `model.evaluate`, `capacities` xác định T_imb | `verifier.verify_result`, test hồi phục và ranh giới |
| (4), Hình 1 | Tổng nhu cầu trừ quota suy giảm ≤ tổng spare sau suy giảm | `recovery_count` riêng từng hành lang | Oracle tự đếm nhu cầu; phân biệt `recovery_schedule` |
| (5), Table 2, tr.4–5 | MIT = max(ceil(τ/(2K)), wake seconds/60); trailing là hàng, leading là cột | `model.mit`, `SEP` | `test_mit_distinct_from_slot`, oracle từng cặp |
| (6), tr.4 | min Σ(αCost+βL); α,β không âm, được nhập công khai | `solver.phase3`, `model.evaluate` | Oracle Cartesian, global oracle trên kịch bản nhỏ |
| (7), tr.4 | Σ K_w = C_w mỗi kỳ; K_w < K_n | `model.validate`, `solver.phase2/3` | Test strict bound, kiểm tra quota độc lập |
| §3.1 và (8), tr.4–5 | RBS, ETOT tăng dần, slot bắt đầu ≥ ETOT, slot τ/K | `model.schedule_corridor` | `verifier.calendar` hiện thực khác, `test_exact_slots_figure4` |
| (9–11), Table 3 | Cost = Σ delayHours × (α_type + 50n_ordinary + 100n_important); H/M/L = 4167/2916/208 mỗi giờ | `model.unit_rate`, `schedule_corridor` | Ví dụ tính tay; oracle hệ số riêng; test tamper cost |
| (12), tr.6 | L = Σ j=1..T_imb (K[j+1]−K[j])²; K[T+1]=K_n | `model.load` | `test_load_has_recovery`, oracle riêng |
| §4.1, (13), Algorithm 1, tr.6–7 | SC=ΣC_w; chi phí v_i(A) dùng slot Tτ/A; DP chọn A_w, chỉ tối ưu delay cost surrogate | `solver.phase1` | Liệt kê phân bổ scalar, tự cấp slot cả khối để kiểm tra v và min |
| §4.2, Algorithm 2, Hình 6, tr.7–8 | Chọn T−1 baffles khác nhau trong A+1 vị trí, đúng C(A+1,T−1) tổ hợp thô | `solver.binary_baffles`, `phase2` | Sinh quota nguyên trực tiếp, interior≥1; test đúng 6 phương án Hình 6 |
| §4.3, (14), Hình 7, tr.8–9 | Đồ thị phân lớp ứng viên, đường s→t chọn một node/hành lang | `solver.phase3` | Liệt kê đường độc lập; test cần trạng thái quota liên kỳ |
| §6.2, tr.9 | Rate C_w K_n/C_n; Need bản in β_need K_n | `solver.baselines`, `apportion` | Trace giữ raw/rounded và Need bản in; lịch được kiểm tra như E-MIT |
| (15), tr.10 | TD tổng phút chậm; AF số chuyến delay>0; AD=TD/AF | `model.evaluate` | Oracle TD/AF/AD, quy ước AD=0 khi AF=0 |
| Tables 4–5, tr.10 | NOC/demand và kết quả công bố | `scenarios.TABLE4`, `PAPER` | Bảng 4 tổng 184 chuyến; API run hiện tại và cột paper tách biệt |

## Các quyết định đã chốt và giới hạn tái lập

1. **Quota nghiêm ngặt:** dùng (7), nguyên không âm đến K_n−1. Algorithm 1 cho phép tổng bằng T×K_n và Bảng 5 ILP có quota 16 bằng normal 16; không dùng những giá trị đó để thay (7).
2. **L có bước hồi phục:** vì (12) chạy đến T_imb và normal phục hồi ngay sau thời tiết. Table 7 lại ghi special case L=0. Ví dụ [8,8]→16 có L=64 trong hồ sơ này. L là proxy biến động chiến lược, không là workload thực.
3. **Không làm tròn lịch:** Figure 4 ghi 60/8=7; chương trình dùng 7,5. Bảng 5 có làm tròn MIT không đồng nhất (K=9 hiển thị 3 phút thay vì ceil(30/9)=4, K=8 hiển thị 4). MIT dùng ceiling theo (5), khác τ/K. Hiển thị có làm tròn, JSON giữ phân số.
4. **Baffles đúng Hình 6:** N=3,T=3 có 6 phương án, không có [3,0,0]/[0,0,3]. Paper không phải phép sinh toàn bộ weak compositions. T=1 có một phương án [N]; T−1>N+1 cho tập rỗng. Không đổi A_w khi pha 3 không có đường.
5. **Sửa lỗi trình bày Algorithm 2 có căn cứ:** dòng 11 in `index[i]==1 and index[i]==0`, dòng 13 gán `index[i]=1` ngay sau gán 0; vòng lặp/điểm break cũng không nhất quán. Dùng phần văn bản “10→01 rồi chuyển các 1 bên trái về đầu”, đặt đúng T−1 bit, lưu sau khi chuẩn hóa, dừng khi không còn 10. Kết quả tái tạo đúng thứ tự sáu node Hình 6. Không tuyên bố chạy literal pseudocode bị lỗi.
6. **Khởi tạo DP:** empty-prefix V_0(0)=0, trạng thái không đạt =∞; v_i(0) là chi phí trì hoãn toàn bộ sang phục hồi, không bằng 0 nếu có chuyến. Algorithm 1 không ghi rõ giá trị khởi tạo V_i^0; quy tắc hiện thực được công bố ở đây, tránh cấp 0 resource mà “xóa” chi phí.
7. **Pha 3 không có pseudocode đầy đủ trong paper:** hiện thực đồ thị có trạng thái tổng quota từng kỳ, backtracking và cận dưới suffix; memo chỉ bỏ prefix kém hơn cùng trạng thái. Trọng số theo (6), còn (14) là trường hợp α=β=1. Kiểm chứng chính xác min trong tập, không xác nhận giống từng dòng mã C của tác giả hay chi tiết [30].
8. **Need bổ sung:** giữ β_need×K_n của bản in trong trace, dùng C_w×β_need để bảo toàn tổng làm đối chứng. β_need dùng nhu cầu mới từng kỳ, chưa cộng backlog; nếu nhu cầu 0 thì dùng tỷ lệ normal. Rate/Need đều có largest remainder có chặn K_n−1, đồng hạng ưu tiên thứ tự hành lang. Đây là quy ước bổ sung đã chốt, không ghi là tái lập literal baseline của tác giả.
9. **Fctl công khai:** tất cả chuyến nhập được cấp RBS và tính chi phí, kể cả chuyến sau T_fc. Sau chân trời dữ liệu không có nhu cầu mới, chỉ thêm năng lực normal để cấp hết slot. Vì vậy không cam kết cùng Fctl của tác giả. T_fc trong kết quả mô tả lúc tồn đọng suy giảm lần đầu sạch, không phải mốc kết thúc cấp slot cho toàn bộ Fctl đã nhập.
10. **(4) lỗi chỉ số tổng:** cận phía phải bản in không nhất quán với “các kỳ sau suy giảm”. Dùng ngữ nghĩa §2.2 và Hình 1: j=T_imb+1 đến T_imb+r. Số đếm có thể đánh giá thấp hồi phục khi slot bỏ trống vì ETOT đến muộn. Báo riêng hồi phục đếm và lịch, không dùng (4) để cắt mất chuyến.
11. **H/M/L:** Table 3 dùng H/M/L; Table 2 dùng heavy/large/small. Ánh xạ H→heavy, M→large, L→small là ánh xạ công bố của bản hiện thực. Khi minh họa MIT bằng một số hành lang, dùng wake lớn nhất 109 giây bảo thủ; checker kiểm tra wake của từng cặp cụ thể.
12. **Miền hỗ trợ:** ΣK_n=C_n; τ là 15/30/60; τ/K_n≥109 giây. Điều này bảo đảm grid RBS không vi phạm Table 2 cả qua biên kỳ. Đầu vào ngoài miền được từ chối, không sửa CTOT rồi tự nhận theo RBS paper. Quy tắc ti≥te dùng dấu ≥ vì §3.1 cho phép slot đúng ETOT và Figure 4 có f1 delay=0, dù §2.3 in dấu >.

## Đầu vào và khả năng kiểm tra

Thời gian ETOT là phút từ `start_hour`, trong [0, data_periods×τ). Kỳ là khoảng nửa mở [tτ,(t+1)τ); đúng biên cuối thuộc kỳ sau. Tie ETOT dùng mã chuyến vì paper không cung cấp tie-break. Hệ số chi phí là đơn vị chi phí của mô hình, paper không xác định tiền tệ.

DP dùng Fraction từ số thập phân đầu vào; chi phí CTOT xuất cả float để vẽ và chuỗi phân số để tái lập. Các giá trị ETOT thập phân trong JSON được coi là đầu vào chính xác, kể cả số sinh từ phép chia của generator; không tự kéo về slot gần nhất. Vì RBS dùng điều kiện ≥, ETOT ngay sau một biên slot có thể chuyển sang slot kế tiếp; cần giữ nguyên JSON khi tái lập và khảo sát độ nhạy khi dùng độ chính xác thời gian khác. Oracle cũng tự dựng lịch với số hữu tỷ nhưng không dùng hàm/chỉ tiêu/constant của solver. Sự độc lập này phát hiện lỗi triển khai, không thay thế xác minh học thuật đối với chỗ paper thiếu rõ.

Giới hạn không giấu: tối đa 20.000 tổ hợp thô mỗi hành lang, 250.000 trạng thái graph, oracle tối đa 50.000 phân bổ/đường/ma trận. Vượt giới hạn thì báo `resource_limit` hoặc `unknown`, không nhận nghiệm tìm dở là tối ưu. Oracle đếm trước khi cấp phát tập lớn.

## Dữ liệu tham chiếu Huang

K_n=[16,12,15,5], C_n=48, C_w=[24,28]. Sáu hàng nhu cầu giữ đúng Table 4 (tổng 184). ETOT synthetic phân bố đều trong giờ. Loại H/M/L luân phiên theo (j+c+t)%3, khách thường 180/100/30 theo loại và 5 khách quan trọng cho j%5=0. Những tham số này được công bố trước chạy, không được điều chỉnh để khớp Cost/AF/TD/AD hoặc 8,1%/6,3%.

Cost công bố 1.069.118 và cost tính mới khác nhau vì ETOT, loại/khách từng chuyến không tương đương; α/β, Fctl, làm tròn và ràng buộc của tác giả cũng chưa đủ dữ liệu tái lập. Không thể chia khác biệt thành mức đóng góp của từng nguyên nhân nếu chưa có dữ liệu gốc. ILP chỉ là cột paper; chưa chạy Gurobi/ILP ở web.
