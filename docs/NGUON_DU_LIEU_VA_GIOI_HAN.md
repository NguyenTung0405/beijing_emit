# Nguồn dữ liệu, đối chiếu paper và giới hạn v0.1.3-GVHD

Đặc tả chính và báo cáo đối chiếu người dùng được giữ nguyên byte ở `docs/references/v013`. SHA nằm trong `evidence/v0.1.3-GVHD/baseline.json`. PDF gốc14trang cũng có bản sao tại đó, DOI10.1155/2019/6059608. HTML Gemini chỉ là tham khảo UX/UI, không được import hoặc chạy trong ứng dụng nghiên cứu.

## Bốn lớp nguồn và provenance

| Lớp | Nội dung | Cách truy vết |
|---|---|---|
| Paper công bố | (1)–(14), Bảng2–7, Hình1–10; số Bảng4–5 trong scenarios.PAPER | PDF local và tab Đối chiếu; không coi cột ILP là bộ giải đã chạy |
| Fixture tổng hợp | S01–S06, ETOT/type/pax và cấu hình đã nghiệm thu | scenarios.py bất biến; SHA/inputJSON trong mỗi API response |
| Đầu vào dẫn xuất | Tập con chuyến/đổi năng lực từ fixture | derivation.from_fixture, policy, retained_ids, excluded_ids, capacities_before/after; không đổi ETOT/type/pax của chuyến giữ lại |
| Kết quả tính thật | quota, CTOT, Cost, TD, AF, AD, L, J, recovery và trace | POST /api/run; inputSHA; exact fractions; verifier độc lập |

Preview D_t−C_t đếm từ input hiện tại, chưa được coi là backlog hay kết quả đã kiểm chứng. Hoạt ảnh chỉ chiếu thời gian CTOT Python lên sơ đồ; hình và tọa độ không là dữ liệu không phận thật.

## Kết quả rà soát độc lập với báo cáo25điểm

Đã đọc trực tiếp các trang3–13; đối chiếu hình ảnh công thức/thuật toán ở trang4,6,7,8 trong lượt nghiên cứu trước, rồi kiểm chứng số qua backend/oracle. Không phát hiện cơ sở đủ chắc để tự đổi lõi. Những diễn đạt cần điều kiện được giữ tại research_notes.py và tab Đối chiếu.

| Điểm | Chứng cứ paper | Hiện thực giữ nguyên và mức chắc chắn |
|---|---|---|
| (5), MIT | Tr4 có ceiling quanh τ/(2K), kết hợp phân cách Bảng2 | Giữ max(ceil(τ/(2K)),wake); bảng có K9→3 khác công thức4. Không đổi để khớp bảng |
| (7), quota | Tr4 in K_w<K_n; Bảng5 ILP có quota bằng normal16 | Miền nguyên0..Kn−1. Chuyển thành≤ cần phê duyệt |
| (8), slot | Tr4–5, Hình4 mô tả slot τ/K; ví dụ60/8 hiển thị7 | Giữ phân số7,5phút; không lẫn slot với MIT |
| Fctl | §3.1/tr5 liên hệ Fctl với Tfc nhưng không cho thuật toán lọc đầy đủ | Tất cả chuyến nhập thuộc Fctl là quy ước đã chốt. H01 là giới hạn chưa xác minh; chưa đủ kết luận chắc code sai cửa sổ |
| Chi phí | (9)–(11), Bảng3; hệ số theo loại và khách | Cộng50×khách thường+100×khách quan trọng là chi tiết hóa có căn cứ; không có dữ liệu gốc chứng minh tương đương số |
| (12), L | Tr6 có chỉ số T+1 chưa định nghĩa trực tiếp; khôi phục normal ở tr4; Bảng7 lại ghi0 khi quota suy giảm hằng | Giữ bước cuối vềKn có cơ sở nhưng là diễn giải, không gọi tác giả đã định nghĩa tường minh. L chỉ proxy |
| Algorithm1 | Tr6–7 in A_w≤T·Kn, surrogate trên cả khối, chưa ghi rõ khởi tạo | Code ưu tiên(7): bound T(Kn−1), v(0) có chi phí thật, empty prefix0. Không nhận sao nguyên pseudocode |
| Algorithm2 | Tr7–8 có lỗi index cùng ô trong điều kiện/gán; văn bản và Hình6 mô tả10→01 | Giữ baffles phân biệt. N3,T3 có6 so với10 weak compositions; thiếu4 trường hợp kỳ giữa0. Không mở miền |
| Pha3 | §4.3/tr8–9 mô tả đồ thị/backtracking nhưng không cung cấp đủ source C | Kiểm chứng min trong tập cố định sau pha1/2; không chứng minh tương đương chương trình C hay tối ưu toàn cục |
| Mục tiêu | (6) có α/β; (14) ghi Cost+L | Default α=β=1 phù hợp cả hai; không âm thầm đổi trọng số |
| Rate/Need | §6.2/tr9: Rate=Cw·Kn/Cn; Need bản in=β_need·Kn; không nói làm tròn | Bounded largest remainder và Need-based* bảo toàn Cw là bổ sung. Need* dùng nhu cầu mới, không cộng backlog; nhu cầu0 fallback rate |
| Bắc Kinh | Bảng4 chỉ số đếm; tr13 cho biết có thể xin dữ liệu từ tác giả | S06 synthetic184 chuyến tham chiếu số đếm, không tái lập Bảng5 hoặc ILP tác giả |

Ví dụ Need bản in kỳ đầu S06 có tổng≈13,4643 khác Cw24; biến thể Need* cho quota[7,6,9,2], tổng24. Trace lưu cả phép tính bản in và phép làm tròn đã áp dụng.

## Các số được chạy lại, không lấy làm hằng số UI

| Ca | E-MIT | Đối chứng / oracle và ý nghĩa |
|---|---|---|
| S01 | Cost=TD0, L=J10 | Rate/Need*: L=J8. Không luôn thắng |
| S02 | Cost7592/15≈506,1333; TD146; AF3; AD146/3; L8; J7712/15 | Ba phương pháp hòa; oracle đủ3 ma trận, gap0 |
| S03 | quota[[3,3],[0,1]], Cost13706,2; TD347; L6; J13712,2 | Rate/Need*: Cost20921,5333, TD237. E-MIT thua TD/AD. Oracle6ma trận J13042,8667, gap2008/3 |
| S05 | infeasible_candidates, không có lịch E-MIT | Có lịch khả thi trong miền rộng hơn. Không dùng lịch đó làm E-MIT |
| S06 | Cost≈930942,26465; TD7339,25; L282; J≈931224,26465 | Rate L118, Need* L120; AD Rate≈44,7061 thấp hơn E≈44,7515. Oracle406800ma trận vượt50000, chưa đủ chứng cứ |

S03 pha1: A_w=[6,1], v_COR1(6)=73223/15, v_COR2(1)=21350/3, tổng59991/5=11998,2. Trong lịch cuối B01 đổi CTOT0→60, tăng chi phí1708, nên Cost cuối13706,2; cộng L6 thành J13712,2. Điều này giải thích pooled surrogate khác Cost cuối mà không đổi thuật toán.

## Ánh xạ chức năng → backend

| Màn hình | Nguồn giá trị |
|---|---|
| Radar, bảng lịch, MIT, quota, kỳ | results[].flights / periods / metrics từ /api/run; playback.js chỉ ánh xạ thời gian và vị trí |
| Đồ thị và inspector | teaching.period_ledgers bổ sung backlog_in/available_demand từ sổ kỳ Python; không thay scheduled bằng min(D+backlog,C) |
| Đối chứng và tỷ lệ | teaching.comparison do Python tính; Rate0 thì tỷ lệ null, không chia0 |
| Ô v_i^j | /api/value-probe kiểm inputSHA, gọi schedule_corridor(aggregate=(A,T)); trả exact Cost và từng dòng chi phí |
| Baffles | binary_baffles hiện hữu, kiểm điều kiện(7); hiển thị tối đa128 bước, không cắt tập của solver |
| Đồ thị pha3 | candidates/chosen_path từ trace; liệt kê lại tối đa512 đường nhỏ để giải thích ràng buộc. Không gọi đây là log mọi node visited |
| Sandbox quota | /api/evaluate-quota: validate shape/strict bound/tổng quota, model.evaluate + verifier.verify_result; inputSHA/quotaSHA riêng |
| Hậu kiểm L | teaching.load_post_evaluation trên quota cố định. L chỉ suy giảm không dùng tái tối ưu |

Mặc định bốn file model.py/solver.py/verifier.py/scenarios.py không đổi byte so với baseline. server.py/teaching.py chỉ thêm giao tiếp và giải thích. Kết quả mảng results của cả6fixture phải bằng baseline đầy đủ.

## Thay đổi giao diện có kiểm tra đơn vị

Tốc độ phát tính từ mili giây thực sang phút mô phỏng bằng elapsed_ms×speed/60000. Chỉnh này sửa đơn vị của hoạt ảnh; không sửa CTOT, thứ tự chuyến, slot hoặc chi phí. Sáu phút trước CTOT vẫn là cửa sổ hình ảnh, không phải thời gian bay từ sân bay đến sector.

## Phần chưa triển khai / chưa xác minh

- Chưa có nghiệm thu trực quan Edge, screenshot mới, console sạch, focus/hitbox hoặc thử offline bằng trình duyệt thật. Xem CHECKLIST_EDGE_V013.md.
- Chưa tạo chuyến vượt fixture, sensitivity nhiều điểm, tối ưu lại L khác, ILP quy mô lớn, quiz/theme switch. Không có nút/dữ liệu giả cho các phần này.
- Muốn đổi < thành≤, bỏ bước phục hồi L, thay Fctl, baffles, bound/init DP, rounding hoặc cách tính baseline phải có phê duyệt riêng và nhánh so sánh; bản này chưa làm.
- Chưa triển khai TSN TMC, thời tiết, quỹ đạo4D, giờ vào sector thực hoặc workload ATC thực.
