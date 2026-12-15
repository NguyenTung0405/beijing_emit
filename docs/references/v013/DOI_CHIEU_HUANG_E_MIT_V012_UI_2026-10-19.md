# Đối chiếu học thuật Huang et al. (2019) ↔ E-MIT Beijing v0.1.2-ui

**Ngày kiểm tra:** 19/10/2026. **Nguồn gốc:** Huang et al. (2019), *Generalized Method of Modeling Minute-in-Trail Strategy for Air Traffic Flow Management*, *Mathematical Problems in Engineering*, DOI 10.1155/2019/6059608 (PDF gốc 14 trang do người dùng cung cấp). **Hiện thực:** `beijing_emit-0.1.2-ui.zip`, các file `model.py`, `solver.py`, `verifier.py`, `scenarios.py`, tài liệu `docs/PHUONG_PHAP_VA_TRUY_VET.md`. Đã tự chạy `python -m unittest discover -s beijing_emit/tests -q`: **40 bài đạt**. Đây là rà soát về tương thích học thuật, không phải chứng minh tương đương mã C chưa công bố.

## Kết luận tổng thể

- **Phù hợp về kiến trúc:** DP cấp tổng năng lực, 0–1 baffles sinh quota theo kỳ, đồ thị phân lớp + backtracking chọn đường; lịch theo RBS; Cost, L được tính. Các ví dụ nhỏ kiểm tra được độc lập.
- **Chưa thể gọi là tái lập chính xác Huang 2019:** đầu vào chuyến của Bắc Kinh không có; một số công thức và bảng paper mâu thuẫn; các quy ước Fctl, L, baseline, rounding, phạm vi miền quota thay đổi tập nghiệm/chỉ số; không tái hiện Bảng 5 hoặc kiểm chứng tương đương mã C/ILP.
- **Một giới hạn đã chứng minh bằng số:** S03 solver trả J=13.712,20, trong khi liệt kê đủ ma trận quota nhỏ tìm J=13.042,87 (khoảng cách 669,33). Pha 3 tối ưu trong tập sau pha 1, không tối ưu toàn cục. S05 không có ứng viên ba pha dù có lịch phân bổ khả thi trong không gian rộng hơn.

## Ma trận những điểm cần công bố

| ID | Nguồn Huang | v0.1.2-ui | Tính chất / mức ảnh hưởng | Kiến nghị |
|---|---|---|---|---|
| H01 | §2.2, §3.1, công thức (1)–(4), (10)–(11): tập chuyến điều tiết `Fctl` được xác định theo thời gian điều tiết `Tfc` | `model.py:4,74-99`: tất cả chuyến nhập vào đều đưa vào RBS/Cost, kể cả ETOT ngoài `Tfc` | **Khác biệt mô hình / cao**, có thể đổi Cost/TD/AF, v, quota | Công bố rõ; so thử cửa sổ chọn chuyến theo Tfc; không gán các số Cost đương nhiên giống tác giả |
| H02 | §2.2, (2),(4) và Hình 1: `Trec` từ cân bằng nhu cầu-quota theo kỳ hồi phục | `model.py:120-130`: song song `recovery_count` theo tổng chênh và `recovery_schedule` theo backlog RBS; `t_rec`/`t_fc` lấy từ lịch | **Diễn giải bổ sung / trung–cao**; lệch khi slot trống hoặc nhu cầu ETOT dồn | Hiển thị hai thước đo, không gọi cùng một khái niệm nếu khác; so ví dụ biên |
| H03 | (5), Bảng 2, Bảng 5: MIT = max(ceil(τ/(2K)), phân cách tàu bay); bảng MIT in một số giá trị khác trần toán học | `model.py:67-68,114`: áp ceiling phút + Bảng 2; hiển thị MIT đại diện với wake 109 giây | **Mâu thuẫn paper / cao cho đối chiếu Bảng 5**; không khớp mọi số MIT tác giả in | Giữ số gốc (5), thêm cột MIT paper và MIT tính, đánh dấu không trùng |
| H04 | (8), Hình 4: `tslot=τ/K`; hình mô tả làm tròn 60/8 thành 7 phút | `model.py:74-99`: dùng `Fraction` chính xác 7,5 phút; bắt đầu slot và gán RBS không sớm hơn ETOT | **Chọn độ chính xác hợp lý / trung**; sai lệch giờ khi cộng nhiều slot | Nêu chọn phân số chính xác, không ép khớp minh họa làm tròn |
| H05 | (5), (8), Bảng 2: cả giới hạn MIT/wake và quota; không cho giải pháp scheduler chuyên biệt cho trường hợp mật độ cực cao | `model.validate:36-38` chỉ chấp nhận τ/K_n >=109 giây và `ΣK_n=C_n`; slot đảm bảo separation trong miền đó, `mit()` không trực tiếp can thiệp CTOT | **Thu hẹp miền hỗ trợ / trung–cao**; không phải giải pháp cho mọi sector | Công bố rõ, thử đầu vào ngoài miền báo lỗi, không quảng cáo bài toán tổng quát |
| H06 | §2.3 (ràng buộc `t_c^i > t_e^i` in trong văn bản) so với §3.1 gán slot tại hoặc sau ETOT, Hình 4 có delay 0 | `model.py:90` dùng `CTOT>=ETOT` | **Mâu thuẫn nội tại paper / thấp**; chọn hướng được RBS/Hình 4 hỗ trợ | Giữ quy tắc ≥ và giải thích |
| H07 | (7) yêu cầu `K_w^{i,j}<K_n^i` nhưng Algorithm 1/Bảng 5 có trường hợp quota bằng K_n (ILP COR1 kỳ 2 =16) | `model.validate:43-46`; `solver.py:18,72`: quota nguyên ≤ K_n−1 | **Mâu thuẫn paper / rất cao**, loại các nghiệm bằng normal | Cần xin GVHD chốt `<` hay `≤` cho nghiên cứu; lập sensitivity cả hai miền (không âm thầm đổi baseline) |
| H08 | (9)–(11), Bảng 3: chi phí loại H/M/L; β theo loại khách; (11) không ghi tường minh tổng của hai nhóm khách trên cùng chuyến | `model.unit_rate:65`: α_type + 50*n_thường + 100*n_quan_trọng | **Chi tiết hóa có căn cứ / trung**; cùng nguyên tắc nhưng không thể chứng minh bộ khách gốc | Ghi bảng ký hiệu gốc, cách tách nhóm và nguồn từng hệ số; không gọi đơn vị tiền cụ thể |
| H09 | (6): trọng số α/β đổi đánh đổi giữa Cost & L; (14): `Cost^g+L^g` không hiện trọng số | `solver.py:74,model.py:131` dùng αCost+βL, mặc định α=β=1 | **Bất nhất giữa phương trình trong paper / trung**; có thể đổi nghiệm nếu trọng số khác | Thông báo α=β=1 là giả định của nhóm; phân tích nhạy cảm tỷ số trọng số, so Eq(6)/(14) |
| H10 | (12) cộng bình phương thay đổi từ j=1 tới T_imb; không định nghĩa tường minh quota j=T_imb+1, trong khi Bảng 7 đặc biệt cho DP-based Load=0 | `model.load:70-72` bổ sung quota hồi phục =K_n làm số hạng cuối | **Xung đột paper / rất cao**; đổi L và J; S02 L=8, S03 L=6 | Cùng GVHD chốt cách định nghĩa L cho luận văn; báo song song L_chỉ_suy_giảm và L_kể_phục_hồi làm sensitivity |
| H11 | §4.1,(13), Algorithm 1: pha 1 tối ưu surrogate v_i^j, không trực tiếp `L`; pseudocode giới hạn tài nguyên có khác (7), thiếu chi tiết khởi tạo | `solver.phase1:13-43`: RBS ước tính trên khối Tτ, dùng DP với v(0) tính thật, empty prefix 0 | **Hiện thực hóa một phần chưa định nghĩa rõ / trung**, DP giá trị phụ thuộc Fctl và quy tắc slot | Công bố quy tắc khởi tạo, tie, v(0); không coi surrogate là Cost cuối |
| H12 | §4.2, Algorithm 2, Hình 6: đặt T−1 baffles giữa A+1 vị trí, ví dụ N=3 T=3 ra 6 cấu hình; pseudocode có lỗi dòng | `solver.binary_baffles:45-63`: sửa 10→01 theo văn bản/Hình 6, không cho quota 0 ở kỳ **giữa** trừ T<=2; không phải mọi weak composition | **Miền ứng viên hẹp / rất cao**; S05 ba pha không có ứng viên dù lịch rộng hơn khả thi | Ghi rõ đây là baffles theo Hình 6, làm bảng phản ví dụ; xin GVHD có cần so bản liệt kê đầy đủ |
| H13 | §4.3,(14), Hình 7: modified shortest path/backtracking, không có pseudocode chi tiết hoặc source C | `solver.phase3:82-122`: DFS, branch-and-bound, memo trạng thái quota, cận suffix; chọn min trên tập ứng viên đã tạo | **Phương pháp tương đương chức năng, chưa chứng minh trùng implementation / cao** | Chứng minh ràng buộc, nghiệm min trong tập; không nhận trùng mã C |
| H14 | §4, (6): bài toán mô hình lý tưởng tìm min J; paper ILP được dùng làm baseline tối ưu | Pha1 đóng đinh A_w nên pha3 không khám phá các phân bổ khác. S03 J 13712,20 vs oracle global 13042,87; Huang full oracle > 50000 | **Giới hạn tối ưu xác minh / rất cao** | Công khai gap S03, dùng chữ 'nghiệm của phương pháp ba pha' thay 'tối ưu toàn cục', cân nhắc thêm ILP/oracle nhỏ |
| H15 | §6.2 Rate-based lý thuyết λ_j K_n, không mô tả quy tắc quota nguyên, giới hạn/làm tròn/đồng hạng | `solver.baselines:135-159` bounded largest remainder, strict K_n−1, tie hành lang | **Baseline bổ sung / trung–cao**, có thể khác Table 5 | Gọi Rate-based theo quy ước làm tròn đã công bố, chỉ so cùng dữ liệu/scheduler |
| H16 | §6.2 Need-based bản in β_need*K_n, với β_need là tỷ trọng traffic; có thể không bảo toàn Σquota=C_w | `solver.baselines:151-159`: Need-based* = C_w × tỷ trọng **nhu cầu mới từng kỳ**, không cộng backlog; fallback rate nếu nhu cầu bằng 0 | **Khác công thức bản in / rất cao**, không tuyên bố tái lập Need nguyên bản | Giữ dấu *, ghi rõ cần xác minh cách tác giả thực tế làm trong Table5; so sensitivity có backlog nếu cần |
| H17 | §6, Table4–5: benchmark Bắc Kinh, đầu vào chi tiết ETOT/tàu bay/khách và αβ không công bố đầy đủ trong bài | `scenarios.py:27-58`: giữ đủ 184 chuyến theo số đếm Table4, nhưng ETOT cách đều, tàu bay luân phiên, hành khách giả định, αβ mặc định 1 | **Thiếu bằng chứng tái lập / rất cao**, mọi Cost/AF/TD/L có thể lệch | Chỉ gọi mô phỏng tổng hợp tham chiếu số đếm Bảng 4, xin tác giả dữ liệu gốc nếu muốn replication |
| H18 | §6, Table5 ILP (Gurobi), thông số người nghiên cứu dùng để đánh giá xấp xỉ tối ưu | `scenarios.PAPER`: lưu cột ILP in trong paper, **không chạy Gurobi ILP** trên dữ liệu hiện tại; global oracle chỉ khi nhỏ | **Thiếu đối chứng / cao** | Không gọi cột ILP là nghiệm mình chạy; nếu nghiên cứu optimum, bổ sung mô hình nguyên trên synthetic riêng |
| H19 | §2.1–2.3 tập trung phân khu gặp *convective weather* | `scenarios.py`: giảm năng lực được nhập trước, không mô phỏng dự báo/hiện tượng thời tiết | **Giản lược phạm vi / trung**; đúng khi nghiên cứu suy giảm capacity bất kể nguyên nhân, chưa mô hình nguyên nhân | Viết rõ đầu vào năng lực ngoại sinh; không tuyên bố mô phỏng thời tiết |
| H20 | Paper bảo đảm cách gán ETOT → CTOT để điều tiết hành lang sector, không cung cấp mô hình quỹ đạo 4D | UI minh họa tàu bay dựa CTOT, không suy ra thời điểm cắt biên sector hoặc occupancy thực | **Giới hạn trình diễn / trung** | Gắn nhãn minh họa lịch CTOT, không biến hình animation thành kiểm chứng xung đột sector |
| H21 | §6.2 AF=ETOT khác CTOT, TD=sum delay, AD=TD/AF | `model.evaluate:101-136` đếm AF khi chậm hữu tỷ >0, AD=0 khi AF=0 | **Phù hợp trên miền không bay sớm; quy ước biên** | Đã kiểm thử, không cần sửa; ghi AD=0 trường hợp AF=0 là convention |
| H22 | §2.2,§6 xuất phát từ τ=1 giờ trong benchmark, paper nhận xét τ có thể 15/30/60 phút | `model.validate:25-26` chỉ cho 15/30/60; `data_periods` giới hạn, số hành lang ≤6, số chuyến ≤1000, giới hạn tài nguyên tìm kiếm | **Giới hạn kỹ thuật / thấp–trung** | Công bố phạm vi hỗ trợ, khi vượt giới hạn báo resource_limit không nhận kết quả |
| H23 | §3.1 first-scheduled-first-served; không công bố quy tắc đồng hạng ETOT | `model.schedule_corridor:77`: sắp (ETOT, id); chỉ định một slot duy nhất; slot không sử dụng không chuyển cho người đến sau | **Quy ước hiển thị/lập lịch / thấp–trung**; tie làm thay Cost khi khác loại | Công bố và kiểm thử hoán đổi mã chuyến đồng ETOT |
| H24 | Table 3 dùng H/M/L, Table 2 dùng Heavy/Large/Small | `model.py:9-11`: H↔Heavy, M↔Large, L↔Small; wake theo hàng trailing/cột leading | **Ánh xạ công bố / thấp** | Giữ nhãn rõ, không gọi M là cỡ thân trung theo phân loại khác mà chưa có dữ liệu |
| H25 | Paper dùng thời gian/chi phí chuẩn theo giờ và một số bảng làm tròn | Code dùng Fraction, xuất float và exact, ETOT số thập phân được coi chính xác; không ép giờ theo hình làm tròn | **Quy ước độ chính xác / trung**; ảnh hưởng cạnh slot/AF cực nhỏ | Nêu đơn vị, làm tròn hiển thị và khảo sát độ nhạy với độ chính xác ETOT |

## Những điều **không** nên đánh đồng với sai thuật toán

1. Code hiển thị MIT khác khoảng slot: công thức (5) khác công thức (8), đúng theo cấu trúc của tác giả.
2. Phần mềm chạy 40/40 test: xác nhận nhất quán code/oracle, nhưng không xác nhận hoàn toàn đặc tả chưa rõ của paper.
3. Cost pha 1 `v_i^j` khác Cost cuối cùng: phương pháp gộp toàn bộ thời gian suy giảm ở §4.1, không phải lỗi.
4. Paper ILP tốt hơn ba pha: không chứng minh ba pha phải ra nghiệm toàn cục; cần phân biệt mức chứng minh.
5. Bài báo xem giảm năng lực do thời tiết, còn nhóm xem mọi nguyên nhân: có thể là mở rộng bài toán nếu giả thiết giảm năng lực được định nghĩa là đầu vào; không phải kết quả tác giả chứng minh cho mọi nguyên nhân.

## Đề nghị ưu tiên trước buổi báo cáo GVHD

**Nhóm A — Chốt định nghĩa/thiết kế:** (A1) L có/không có bước phục hồi, (A2) quota `<K_n` hay `<=K_n`, (A3) có cần sửa/đối chiếu tập baffles với tập mọi quota khả thi, (A4) phạm vi `Fctl`/`Tfc` và lập lịch ETOT/sector, (A5) xem Need-based* như baseline được định nghĩa độc lập, không phải kết quả gốc.

**Nhóm B — Minh chứng học thuật:** (B1) một kịch bản nhỏ tính tay đầy đủ, (B2) một kịch bản 2 kỳ có trường hợp E-MIT tốt hơn Rate nhưng không global optimum, (B3) giải thích surrogate DP khác final Cost, (B4) thí nghiệm độ nhạy α/β; (B5) so MIT Eq(5) với những giá trị in Table5.

**Nhóm C — Dữ liệu và phạm vi:** (C1) nỗ lực xin dữ liệu bay gốc hoặc chấp nhận nghiên cứu dữ liệu tổng hợp có nguồn, (C2) không gọi 184 chuyến synthetic là dữ liệu gốc Bắc Kinh, (C3) không tuyên bố ILP tái lập, (C4) phân biệt animation CTOT và quỹ đạo/sector-entry.

**Tuyên bố phù hợp để dùng với GVHD:**

> Nhóm đã hiện thực hệ thống mô phỏng dựa trên khung phương pháp E-MIT ba pha được Huang và cộng sự (2019) công bố. Các phép tính và ràng buộc cốt lõi được đối chiếu theo phương trình và kiểm chứng bằng các kịch bản nhỏ, nhưng không khẳng định tương đương mã C gốc hoặc tái lập đúng Bảng 5, do thiếu dữ liệu cấp chuyến và một số điểm chưa đồng nhất trong công bố. Nhóm đang xác định và công khai quy ước bổ sung, đồng thời dùng đối chứng và phân tích độ nhạy để đánh giá mức ảnh hưởng của chúng.

## Chỉ dẫn truy vết mã nguồn

- `model.py`: 19–63 kiểm tra miền; 65 chi phí chuyến; 67–72 MIT/L; 74–99 RBS và chi phí; 101–136 đánh giá lịch, backlog, hồi phục và mục tiêu.
- `solver.py`: 13–43 DP và `v_i^j`; 45–80 baffles; 82–122 backtracking/đường; 135–163 Rate/Need; 166+ chạy và ghi quy ước.
- `scenarios.py`: 4–16 Table4–5; 19–58 bộ dữ liệu tổng hợp; `recovery` là S03 và `huang` là S06.
- Trích dẫn trang: paper tr.3–4 (§2, (1)–(7)); tr.5–6 (§3,(8)–(12)); tr.6–7 (§4.1,(13)); tr.7–9 (§4.2–4.3,(14)); tr.9–13 (§5–6, Tables4–7).

## Cảnh báo diễn giải thêm về kịch bản S01

S01 có **Cost=0 và TD=0** đối với cả ba phương pháp, nhưng **L(E-MIT)=10, L(Rate)=L(Need*)=8**, do đó nếu α=β=1 thì J(E-MIT)=10 > J(Rate)=8. Đây là minh chứng rằng **E-MIT ba pha không mặc nhiên tốt nhất về J trong mọi kịch bản tổng hợp**, nhất là khi pha 1 tối ưu surrogate Cost và nghiệm đồng hạng được phá vỡ bằng thứ tự xác định; không phải bằng chứng paper nói E-MIT luôn thắng. Kết quả này không làm mất giá trị S03/S06; nó củng cố yêu cầu công khai các giới hạn của phương pháp.
