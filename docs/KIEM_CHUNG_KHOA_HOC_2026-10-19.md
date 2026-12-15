# Kiểm chứng khoa học E-MIT v0.1.3-GVHD, ngày 19/10/2026

## Kết luận và phạm vi chứng nhận

Ứng dụng hiện thực khung **DP phân bổ tổng tài nguyên → tổ hợp 0–1 theo Hình 6 → tìm đường có ràng buộc năng lực**, với RBS, Cost và Load được tính từ chuyến đầu vào. Các fixture S01–S06 đã được chạy lại trong lần rà soát này. Không sửa công thức, thuật toán, thứ tự phá đồng hạng hoặc miền ứng viên của lõi.

Có đủ bằng chứng xác nhận số học và lựa chọn trong **miền hiện thực đã công bố**. Chưa có đủ bằng chứng để gọi đây là bản tái lập hoàn toàn Huang 2019 hoặc khẳng định E-MIT luôn đạt nghiệm tối ưu toàn cục. S01 và S03 chứng minh giới hạn tối ưu; S05 chứng minh tập ứng viên ba pha có thể rỗng trong khi bài toán quota rộng hơn vẫn khả thi. Đây không tự động là lỗi triển khai.

Các điểm cần giữ nguyên và công bố gồm cách xác định Fctl, bước phục hồi trong L, quota nghiêm ngặt `< K_n`, độ chính xác slot, phá đồng hạng, trọng số, làm tròn baseline và Need-based*. Không có phát hiện mới nào trong báo cáo này đòi hỏi sửa lõi ngay. Thay các quy ước này sẽ có thể thay nghiệm, nên phải trình bằng chứng và nhận chấp thuận riêng trước khi thực hiện.

## Nguồn và cách kiểm tra

Nguồn học thuật chính là Huang, J., Xu, Q., Yan, Y., Ding, H. và Tian, J. (2019), *Generalized Method of Modeling Minute-in-Trail Strategy for Air Traffic Flow Management*, *Mathematical Problems in Engineering*, Article 6059608, 14 trang, [DOI và toàn văn tại nhà xuất bản](https://onlinelibrary.wiley.com/doi/10.1155/2019/6059608).

Đã đọc bản PDF gốc người dùng cung cấp, lưu tại [PDF tham chiếu](references/v013/pdf_download_F9D5DCA3-93E0-4B2F-AD15-BB3AA4C78590.pdf), và đối chiếu bản toàn văn của nhà xuất bản trực tuyến ngày 19/10/2026. Các công thức có bố cục phức tạp được kiểm tra bằng ảnh render PDF, đặc biệt trang 4, 6, 8; không chỉ dựa vào OCR. Số trang dưới đây là số trang in của bài báo. File `page-03.txt` đến `page-13.txt` là bản trích xuất hỗ trợ tra cứu, không thay thế PDF khi ký hiệu/OCR không rõ.

Mã đã đọc: `model.py`, `solver.py`, `verifier.py`, `teaching.py`, `research_notes.py` và `scenarios.py`. Chỉ số dòng dưới đây là tại thời điểm rà soát; hàm được nêu để vẫn truy tìm được nếu dòng thay đổi. Báo cáo tham khảo cũ `references/v013/DOI_CHIEU_HUANG_E_MIT_V012_UI_2026-10-19.md` được dùng như danh sách vấn đề cần xác minh, không được coi là bằng chứng cao hơn bài báo.

Chứng cứ thực thi: gọi trực tiếp `solver.run()` cho cả sáu fixture; kiểm tra trace, lịch, chỉ tiêu, verifier độc lập và oracle toàn tập; dựng riêng phép tính S02 bằng `fractions.Fraction` trong một chương trình không import `model`, `solver` hoặc `verifier`. Phép kiểm tra API và giao diện thuộc biên bản nghiệm thu chung, không được suy ra từ việc chạy hàm Python trong báo cáo này.

Phân loại sử dụng nhất quán:

- **Phù hợp paper:** có phương trình, mô tả hoặc hình trực tiếp hỗ trợ.
- **Quy ước bổ sung:** chi tiết cần để chạy phần mềm nhưng paper chưa quy định đầy đủ.
- **Điểm paper chưa rõ:** nguồn thiếu chi tiết hoặc có mâu thuẫn nội tại; chưa đủ căn cứ kết luận lõi sai.
- **Sai lệch đã chứng minh:** khác biệt xác định được với một công thức/miền hoặc một tuyên bố; phải nêu rõ đối tượng khác biệt. Sai lệch của Need-based* so với công thức baseline in trong paper không đồng nghĩa E-MIT sai.

## Đối chiếu phương trình và thuật toán

| Nội dung | Bằng chứng trong paper | Hiện thực và kết luận |
|---|---|---|
| MIT, (5) | Tr.4: `t_int = max(ceil(τ/(2K_w)), t_sep)`; Table 2 tr.5 quy định phân cách theo loại tàu bay dẫn/đi sau. | `model.py:67`, `mit()`, dùng ceiling cho thành phần `τ/(2K)` theo phút rồi so với Table 2 đổi giây sang phút. **Phù hợp paper** về phép tính; nhãn MIT đại diện lấy cặp bảo thủ 109 giây là **quy ước bổ sung**. K=0 trả `None`, không chia cho 0. MIT khác khoảng slot (8). |
| Mục tiêu, (6) | Tr.4: `J = Σ_i(α Cost_i + β L_i)`; trọng số điều chỉnh đánh đổi. | `model.py:131`, `solver.py:74`: cùng biểu thức, số hữu tỷ. **Phù hợp paper**. Mặc định `α=β=1` do nhóm khai báo, là **quy ước bổ sung**, không phải giá trị tác giả đã xác nhận. Cost có đơn vị chi phí; L là proxy bình phương biến động quota, nên không gán ý nghĩa tiền cho J. |
| Quota, (7) | Tr.4: tổng quota hành lang bằng năng lực kỳ; quota từng hành lang `< K_n`. | `model.py:36–46`, `solver.py:18,72`: quota nguyên không âm, tổng bằng `C_w`, chặn `K_n−1`. **Phù hợp công thức in (7)**; tính nguyên/không âm được làm tường minh. Algorithm 1 tr.7 dùng chặn tổng `T K_n`, và Table 5 tr.10 có ILP COR1 kỳ hai bằng 16 khi normal=16: **điểm paper chưa rõ**. Không âm thầm đổi `<` thành `≤`. |
| Slot/RBS, (8) | Tr.5: slot span `τ/n_slot`; xếp chuyến theo ETOT, cấp slot chưa dùng tại hoặc sau ETOT, lấy đầu slot làm CTOT. Hình 4 tr.6 minh họa. | `model.py:74`, `schedule_corridor()`: lưới cố định, phân số chính xác, `CTOT ≥ ETOT`, mỗi slot dùng một lần; slot bỏ trống không dời. **Phù hợp mô tả RBS**. Đồng ETOT xếp theo mã chuyến là **quy ước bổ sung**. Paper ghi `t_c > t_e` tại tr.4 nhưng cho phép bằng tại §3.1/Hình 4: **điểm paper chưa rõ**, chọn `≥` có căn cứ trực tiếp. |
| Cost, (9) | Tr.5: Cost là tổng chi phí tàu bay và hành khách. | `model.py:65,94`: `(CTOT−ETOT)/60 × (aircraft_rate + 50 ordinary + 100 important)`. **Phù hợp cấu trúc**. Không khai báo một loại tiền cụ thể vì bài báo không chỉ định. |
| Chi phí tàu bay, (10) | Tr.5–6/Table 3: H=4167, M=2916, L=208 mỗi giờ. | `model.py:9,65`, hệ số đúng; delay phút chia 60. **Phù hợp paper**. Ánh xạ H/M/L sang heavy/large/small của Table 2 được công bố trong mã. |
| Chi phí hành khách, (11) | Tr.5: số khách × đơn giá giờ × delay; khách thường 50, khách quan trọng 100. | Cộng riêng hai nhóm khách trong cùng chuyến là **quy ước chi tiết hóa có căn cứ**. Không có dữ liệu từng chuyến của tác giả để chứng minh tương đương số. |
| Load, (12) | Tr.6: tổng từ `j=1..T_imb` của `(K_w^{g,j+1}−K_w^{g,j})²`; tr.4 yêu cầu phục hồi về `K_n` sau thời tiết. Chưa định nghĩa trực tiếp `K_w^{g,T_imb+1}`. Table 7 tr.12–13 nói DP quota không đổi cho Load=0. | `model.py:70`, `load()`, nối thêm `K_n`, nên L có bước cuối phục hồi. Có căn cứ từ cận tổng (12) và quy tắc phục hồi, nhưng xung đột với diễn giải Table 7: **điểm paper chưa rõ**. `teaching.py:85+` cho L chỉ trong suy giảm và phần phục hồi để khảo sát sau khi đã cố định quota; không tái tối ưu. Không gọi L là số đo workload thực. |
| Pha 1/DP, (13) | Tr.6–7: gộp `SC=Σ_t C_w^t`, tính `v_i^a` bằng slot `Tτ/a` trong khối suy giảm, sau đó normal `τ/K_n`; phân bổ tổng bằng DP. | `solver.py:13`, `phase1()`, dùng đúng surrogate này; `model.schedule_corridor(aggregate=(a,T))`. **Phù hợp cấu trúc paper**. `v_i^0` vẫn tính chi phí phải chờ phục hồi; prefix không có hành lang có cost=0; tie theo thứ tự duyệt xác định: **quy ước bổ sung**. Chặn tổng `T(K_n−1)` ưu tiên (7); không coi surrogate `v` là chi phí lịch cuối. |
| Tổ hợp 0–1/Hình 6 | §4.2 tr.7–8: chọn `T−1` vị trí baffles khác nhau từ `N+1`, số cấu hình `C(N+1,T−1)`; Hình 6 cho sáu quota khi N=3,T=3. | `solver.py:45`, `binary_baffles()`, tái hiện đúng sáu cấu hình và thứ tự Hình 6, xem bảng dưới. **Phù hợp Hình 6**. Pseudocode Algorithm 2 tr.8 có dòng gán chỉ số lặp; mã làm `10→01` theo lời văn/hình. T=1 dùng `[N]` là **quy ước bổ sung cho biên**. Không mở rộng thành toàn bộ weak compositions. |
| Pha 3/MSP, (14) | §4.3 tr.8–9, Hình 7: một node ứng viên mỗi hành lang, chọn đường bằng modified shortest path/backtracking, bảo toàn năng lực từng kỳ; trọng số vào node là `Cost_g+L_g`. | `solver.py:82`, `phase3()`: trạng thái `(layer, used_quota_by_period)`, backtracking, cận suffix và memo prefix; tổng quota cuối phải bằng từng `C_w`. **Phù hợp chức năng mô tả**, được oracle kiểm tra min trong tập. Eq.(14) không hiện α/β, còn (6) có: **điểm paper chưa rõ** khi trọng số khác 1. Mã dùng (6), trùng (14) khi α=β=1. Không nhận đã tái lập code C hoặc đường duyệt gốc. |

### Hai khoảng thời gian cần phân biệt

Với τ=60 phút và K=2, **khoảng slot RBS là 30 phút**, còn **MIT tối thiểu là 15 phút** trước khi xét phân cách tàu bay. Với K=1, hai số tương ứng là 60 và 30 phút. MIT là giới hạn tối thiểu; khoảng slot là lưới phân bổ CTOT dùng để tạo lịch. Không thay một số bằng số còn lại trong sơ đồ.

Trong miền hỗ trợ, `τ/K_n ≥ 109/60 phút` và `Σ K_n=C_n` (`model.validate()`). Vì quota suy giảm nhỏ hơn normal, slot không ngắn hơn miền này. Lịch không phải một scheduler tổng quát cho mọi mật độ bất kỳ. Verifier kiểm tra phân cách theo cặp tàu bay, cả qua ranh giới kỳ. Đây là **quy ước thu hẹp miền hỗ trợ**, không phải khẳng định bảo đảm cho dữ liệu ngoài miền.

Paper/Hình 4 viết `60/8=7 phút` thay vì 7,5; Table 5 cho K=9 một số MIT=3 phút trong khi ceiling ở (5) cho 4 phút. Đây là **mâu thuẫn số học trong nguồn**. Mã giữ phân số chính xác của (8) và ceiling của (5); không chỉnh thuật toán để khớp số minh họa làm tròn.

### Kiểm tra trực tiếp Hình 6

| Bits | Quota theo Hình 6 và mã |
|---|---|
| 1100 | (0,1,2) |
| 1010 | (0,2,1) |
| 0110 | (1,1,1) |
| 1001 | (0,3,0) |
| 0101 | (1,2,0) |
| 0011 | (2,1,0) |

Tập mọi quota nguyên không âm tổng 3 có 10 phần tử; bốn phần tử có kỳ giữa bằng 0 là `(0,0,3)`, `(1,0,2)`, `(2,0,1)`, `(3,0,0)` không thuộc Hình 6. **Giới hạn miền đã chứng minh**, nhưng không đủ căn cứ gọi việc bám đúng Hình 6 là lỗi code. Với N=0,T=3, cần hai baffles nhưng chỉ có một vị trí, nên tập rỗng; đây là nguyên nhân S05.

### Phạm vi tối ưu pha 3

Mỗi node có Cost và L phụ thuộc toàn bộ quota của chính hành lang đó. Cộng trọng số của một node ở mỗi layer cho đúng J. Tương lai chỉ phụ thuộc layer tiếp theo và vector quota đã dùng, nên ghi nhớ prefix có cost tốt nhất trên cùng trạng thái không bỏ một nghiệm tốt hơn. Cận tổng min-cost suffix và cận quota từng kỳ chỉ cắt các nhánh không thể tốt hơn hoặc không thể đạt target. Đây là lý do kiểm tra theo mô tả đồ thị có giá trị; vẫn không phải chứng minh trùng chương trình C chưa công bố.

Pha 1 đã cố định `A_w`. Pha 3 tìm min **trong tập node sau pha 1/2**, không tìm min mọi ma trận quota của (7). `verifier.phase_audit()` tạo quota trực tiếp bằng số nguyên, không gọi generator của solver; oracle `global_audit()` bỏ điều kiện A_w/Hình 6 và xét toàn bộ ma trận quota khi số lượng ≤50.000. Hai miền chứng nhận khác nhau phải được trình bày riêng.

## Fctl, hồi phục và phương pháp đối chứng

| Nội dung | Bằng chứng và phân loại | Cách công bố trong ứng dụng |
|---|---|---|
| Fctl | §3.1 tr.5 nói xác định theo Tfc, §2.2 tr.3 bắt đầu từ tập chuyến kế hoạch; không cho thuật toán lọc Fctl đầy đủ, và dữ liệu cấp chuyến không được in. `model.py:1–5,74+` coi tất cả chuyến nhập là Fctl. **Quy ước bổ sung/điểm paper chưa rõ**; chưa chứng minh một cửa sổ lọc cụ thể của tác giả khác code. | Mọi chuyến nhập đều được lập lịch/tính chi phí; ngoài chân trời dữ liệu, nhu cầu mới bằng 0 và năng lực về normal. Không nói ứng dụng tự lọc đúng Fctl tác giả. |
| Hồi phục | (1)–(4), tr.3–4, dùng cân bằng số đếm; Hình 1 có 12 chuyến tồn và hai kỳ phục hồi. `model.evaluate()` trả riêng `recovery_count` và `recovery_schedule`, còn `t_rec/t_fc` lấy từ hết backlog theo lịch. **Quy ước bổ sung**. | Cần phân biệt số kỳ cân bằng tổng và số kỳ sạch tồn theo slot. Ví dụ một hành lang normal3, quota1, chuyến ETOT59: số đếm dự báo 0 kỳ, nhưng slot0 đã qua nên CTOT60, lịch cần 1 kỳ. Không đồng nhất hai thước đo. |
| Rate-based | §6.2 tr.9 cho `C_w K_n/C_n`, chưa quy định quota nguyên và tie. `solver.baselines()/apportion()` dùng phần dư lớn nhất có chặn `K_n−1`, tie theo thứ tự hành lang. Công thức tỷ lệ **phù hợp**, quy tắc nguyên hóa là **bổ sung**. | So sánh công bằng trên cùng Fctl, RBS, Cost, miền quota và trọng số; không nhận đã khớp Table 5. |
| Need-based* | §6.2 tr.9 in `β_need,i,j K_n^i`, β là tỷ trọng lưu lượng từng kỳ. Code dùng `C_w × tỷ trọng nhu cầu mới`, không cộng backlog; kỳ nhu cầu 0 dùng tỷ lệ normal. **Sai lệch đã chứng minh so với công thức baseline in**, đã chủ ý công bố bằng dấu *. | Gọi Need-based* theo quy ước của ứng dụng. Không gọi là tái lập baseline nguyên bản. Paper không mô tả cách nguyên hóa/tổng quota đủ để suy ra baseline C gốc. |
| ILP | §6.2 tr.9–10 dùng Gurobi; dữ liệu cấp chuyến và mô hình chi tiết không có trong kho. `scenarios.PAPER` chỉ chép số công bố để tham khảo. **Giới hạn bằng chứng**. | Cột paper ILP là số tác giả công bố; oracle nhỏ của ứng dụng là liệt kê, không phải lần chạy lại Gurobi. |
| Trec và CTOT trên radar | Paper mô tả CTOT rồi điều tiết luồng; không có quỹ đạo 4D, thời gian bay từ sân bay đến sector hay occupancy thực. **Giới hạn dữ liệu/mô hình**. | Animation biểu diễn lịch CTOT. Không diễn giải máy bay tới CTOT là thực tế cắt biên sector; không suy ra an toàn xung đột 4D từ radar này. |

`research_notes.QUALIFICATIONS` đã nêu điều kiện cho Fctl, hồi phục, Load, DP, Hình 6 và MSP. Các điều kiện này cần đi kèm nội dung báo cáo cũ H01–H25 để tránh biến một điểm chưa rõ thành cáo buộc lỗi đã chứng minh.

## Tính độc lập bằng tay S02

Đầu vào: τ=60 phút, normal hành lang `(4,3)`, `C_n=7`, năng lực kỳ suy giảm `C_1=3`, năm chuyến L không hành khách, đơn giá 208/giờ. ETOT tính từ 20:00: COR1 A01=0, A02=1, A03=2; COR2 B01=0, B02=1. Kỳ là nửa kín `[20:00,21:00)`; CTOT21:00 thuộc kỳ phục hồi.

Pha 1 có ba phân bổ tổng thỏa `(7)`: `(1,2)`, `(2,1)`, `(3,0)`. Vì chỉ một kỳ suy giảm, pooled slot và slot cuối giống nhau. Tính bằng lưới (8), không gọi solver:

| Quota COR1/COR2 | CTOT COR1 (phút) | CTOT COR2 (phút) | TD | Cost chính xác | L gồm phục hồi | J khi α=β=1 |
|---|---|---|---:|---:|---:|---:|
| (1,2) | 0,60,75 | 0,30 | 161 | 8372/15 | 10 | 8522/15 |
| **(2,1)** | **0,30,60** | **0,60** | **146** | **7592/15** | **8** | **7712/15** |
| (3,0) | 0,20,40 | 60,80 | 196 | 10192/15 | 10 | 10342/15 |

Do đó DP chọn `A_w=(2,1)`. T=1 nên pha 2 có một node mỗi hành lang và pha 3 chỉ có một đường. Chi tiết lịch:

| Chuyến | ETOT | CTOT | Delay phút | Cost chính xác |
|---|---|---|---:|---:|
| A01 | 20:00 | 20:00 | 0 | 0 |
| A02 | 20:01 | 20:30 | 29 | 1508/15 |
| A03 | 20:02 | 21:00 | 58 | 3016/15 |
| B01 | 20:00 | 20:00 | 0 | 0 |
| B02 | 20:01 | 21:00 | 59 | 3068/15 |

`TD=29+58+59=146 phút`; `AF=3`; `AD=146/3=48,6667 phút/chuyến chậm`. `Cost=146×208/60=7592/15≈506,133333`; `L=(4−2)²+(3−1)²=8`; `J=7712/15≈514,133333`. Cuối kỳ 1 có hai chuyến tồn A03/B02; hai chuyến này có CTOT ngay đầu kỳ phục hồi. `T_rec=1 kỳ`, `T_fc=2 kỳ` theo lịch; không được diễn giải Trec=1 là hai chuyến phải chờ thêm trọn 60 phút tính từ 21:00.

Rate-based raw `(12/7,9/7)` làm tròn thành `(2,1)`; Need-based* raw `(9/5,6/5)` cũng thành `(2,1)`. **Cả ba phương pháp đồng hạng toàn bộ chỉ tiêu**, không có tỷ lệ cải thiện riêng cho E-MIT trong S02.

## Số thật của các kịch bản sau khi chạy lại

Các số sau là kết quả fixture không chỉnh sửa, không phải số bắt buộc cho đầu vào người dùng đã sửa. Dấu `*` là nhãn trình bày của baseline Need-based; key nội bộ vẫn là `Need-based`. Cost và J hiển thị làm tròn 6 chữ số; tính toán nội bộ dùng phân số.

| Fixture | Phương pháp | Quota theo từng hành lang | Cost | TD phút | AF | L | J |
|---|---|---|---:|---:|---:|---:|---:|
| S01 | E-MIT | (1); (2) | 0 | 0 | 0 | 10 | 10 |
| S01 | Rate / Need* | (2); (1) | 0 | 0 | 0 | 8 | 8 |
| S02 | Cả ba | (2); (1) | 506,133333 | 146 | 3 | 8 | 514,133333 |
| S03 | E-MIT | (3,3); (0,1) | 13706,200000 | 347 | 7 | 6 | 13712,200000 |
| S03 | Rate / Need* | (2,2); (1,2) | 20921,533333 | 237 | 8 | 6 | 20927,533333 |
| S04 | Cả ba | (0); (0) | 19104 | 105 | 2 | 25 | 19129 |
| S05 | E-MIT | Không có ứng viên | Không có lịch | Không có lịch | — | — | — |
| S05 | Rate / Need* | (0,0,0); (0,0,0) | 624 | 180 | 1 | 18 | 642 |
| S06 | E-MIT | (8,10); (1,9); (13,5); (2,4) | 930942,264648 | 7339,25 | 164 | 282 | 931224,264648 |
| S06 | Rate | (8,9); (6,7); (8,9); (2,3) | 940406,267685 | 7376,50 | 165 | 118 | 940524,267685 |
| S06 | Need* | (7,9); (6,7); (9,9); (2,3) | 940485,767090 | 7391,25 | 164 | 120 | 940605,767090 |

**S01:** Pha 1 có Cost surrogate đồng hạng bằng 0 và chọn `A_w=(1,2)` theo tie xác định; một kỳ chỉ còn một đường trong miền A_w đó. E-MIT có J=10, kém J=8 của hai đối chứng. Oracle toàn tập xét đủ ba quota và xác nhận gap=2. Không thay tie hoặc trọng số để làm E-MIT thắng.

**S03:** `SC=7`, pha 1 chọn `A_w=(6,1)` với pooled cost `59991/5=11998,2`. Lịch cuối có Cost `68531/5=13706,2`, hơn pooled cost đúng 1708. COR1 có cùng lưới 20 phút trong hai cách; khác biệt ở COR2: một lượt pooled được đặt tại phút 0, nhưng quota cuối `(0,1)` đặt lượt đó tại phút 60 để bảo toàn năng lực từng kỳ. B01 vì thế chậm thêm 60 phút, đơn giá 1708/giờ. So với Rate/Need*, Cost giảm `7215,333333` nhưng TD tăng 110 phút. COR1 có nhiều chuyến M với 100 khách thường, đơn giá 7916/giờ, trong khi các chuyến COR2 L với 30 khách thường có đơn giá 1708/giờ; chuyển chậm sang COR2 có thể hạ Cost dù tăng tổng phút. Đây là đánh đổi có thật trên dữ liệu này, không phải cải thiện tất cả tiêu chí. Oracle xét đủ sáu ma trận quota, tìm `[[3,2],[0,2]]`, J=`13042,866667`; gap E-MIT=`2008/3≈669,333333`. **Không tối ưu toàn cục đã được chứng minh**, còn min trong tập sau A_w vẫn được chứng nhận.

**S05:** `A_w=(0,0)`, N=0,T=3 làm baffles rỗng. Trạng thái đúng là `infeasible_candidates`, không có trường metrics/lịch E-MIT; không thay bằng 0 hoặc lấy lịch đối chứng làm E-MIT. Toàn bộ miền quota (7) vẫn có một ma trận `[[0,0,0],[0,0,0]]`; A01 ETOT0 nhận CTOT180 ở kỳ phục hồi, Cost624, L18, J642. Vì vậy không được nói bài toán bất khả thi toàn cục. Verifier E-MIT tổng hợp trả `unknown` do không có lịch để chứng nhận; phép liệt kê độc lập vẫn xác nhận không có đường trong miền ứng viên.

**S06:** 184 chuyến, bốn hành lang, hai kỳ suy giảm, sáu kỳ dữ liệu, `C_n=48`, normal `(16,12,15,5)`, capacities `(24,28)`. Số đếm theo kỳ/hành lang lấy từ Table 4 tr.10; **ETOT đều trong giờ, loại tàu bay luân phiên và khách là dữ liệu tổng hợp** ở `scenarios.py:45–58`. Bài báo tr.13 nói dữ liệu có thể xin tác giả; không có bộ flight-level gốc trong kho. Không gọi đây là dữ liệu từng chuyến Bắc Kinh hoặc tái lập Table 5. Pha 1 chọn `A_w=(18,10,18,6)`; oracle pha 3 liệt kê 4719 đường, 289 đường khả thi, chứng nhận min J=`931224,2646475257` trong miền ứng viên. Oracle toàn tập dừng công khai vì 406800 ma trận >50000; kết luận tối ưu toàn cục là `unknown`. E-MIT có L282, lớn hơn Rate118/Need*120: vẫn phải hiển thị bất lợi này dù Cost thấp hơn.

Mọi phương pháp có lịch ở S01–S06 được verifier trả `pass`; ngoại lệ có chủ ý là E-MIT S05 `unknown` như giải thích trên. `pass` là chứng nhận nhất quán với mô hình và miền đã mã hóa, không giải quyết mâu thuẫn trong paper hoặc chứng nhận số tác giả công bố.

## Khả năng giải thích và truy vết

`teaching.value_probe()` truy hồi lịch pooled từ backend cho từng ô `v_i^a`, kèm phân tách đơn giá tàu bay/khách. `teaching_summary()` dựng baffles, quota bị loại và đồ thị từ chính trace; bảng đường chỉ liệt kê khi ≤512 tổ hợp và baffles hiển thị tối đa 128 bước. Đó là giới hạn **hiển thị**, không phải cắt tập solver. Quota sandbox được `manual_evaluation()` kiểm tra riêng và mang tên Quota thủ công, không ghi đè nghiệm E-MIT.

Verifier không import `model.py`/`solver.py`: tự dựng slot, hệ số, baseline nguyên hóa, phép liệt kê DP, miền ứng viên và toàn tập. Sự độc lập này làm giảm rủi ro lặp lỗi triển khai, nhưng cả hai vẫn dùng chung quy ước nghiên cứu đã công bố. Do đó không dùng verifier để tuyên bố đã giải quyết Fctl/Load hoặc khớp code C.

Số `_exact` xác nhận phép tính trên đầu vào đã nhập; số thập phân ETOT được hiểu theo `Fraction(str(value))`. Với S06, ETOT synthetic được tạo bằng float rồi coi chuỗi thập phân đó là giá trị khai báo. “Chính xác hữu tỷ” không có nghĩa dữ liệu đầu vào có độ chính xác đo lường tương ứng. Làm tròn chỉ để hiển thị giờ/chi phí, không được làm tròn trước khi tính delay, AF hoặc Cost.

## Dấu vân tay nguồn được rà soát

SHA-256 tại thời điểm rà soát, giúp phân biệt chứng cứ của bản lõi đang dùng:

| File | SHA-256 |
|---|---|
| `model.py` | `9E82E4F473DE3FCF721D4E1D6666E9C96DC0D9AAC408DC80DC8812762778B6DE` |
| `solver.py` | `B6D810F914B9AA1943B4FC54A9CC463ACB2D8CA08E30F4D271A29D4F70709B1E` |
| `verifier.py` | `EE80DB968A1F872CC558E6F7A613C6A94322A1FFAF8BA9A9029774880B1D305A` |
| `teaching.py` | `DFA4283C5AF39F4447456DC85092755711AE8D973E9C8FFB69ECBD3B43522CD6` |
| `research_notes.py` | `5CB200813918B9B9503B76D86C9316A45927C47DEEC2544F26B7B4CB283C5D93` |
| PDF gốc tham chiếu | `A584E9B387920E97B5D12830BC31A53B86267CAFB0C76C8BFCCE2E7B4375BE89` |

Kết quả sau chỉnh dữ liệu phải gắn lại với đầu vào/hash hiện hành; bảng fixture trong báo cáo chỉ là chứng cứ tái kiểm tra, không được dùng làm kết quả tính sẵn cho giao diện.
