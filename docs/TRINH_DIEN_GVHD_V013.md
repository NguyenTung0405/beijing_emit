# Kịch bản trình bày GVHD8–10phút — v0.1.3-GVHD

Trước buổi báo cáo hoàn thành CHECKLIST_EDGE_V013.md, chuẩn bị Edge100%/F11 và cửa sổ lệnh Python. Bản giao hiện chờ nghiệm thu trực quan; không coi các mô tả dưới đây là bằng chứng đã diễn tập thành công trên Edge.

1. **0:00–1:00 — S02 trước tính.** Chỉ bốn thẻ7/5/3/+2. Nói năng lực7 là khả năng, nhu cầu5 là số mới của kỳ. Gap+2 chưa mặc nhiên là backlog trong mọi ca. Chọn4chuyến rồi trả preset để giải thích đầu vào dẫn xuất và invalidation.
2. **1:00–2:15 — S02 sau tính.** Quota2/1, tổng3; CTOT3, tồn2 cuối kỳ. Chọn một chuyến ở bảng/radar, xem ETOT→CTOT, delay và chi phí; tua21:00 để thấy năng lực7 và hai chuyến tồn được giải phóng. Ba đối chứng hòa, không chứng minh E-MIT luôn tốt hơn.
3. **2:15–3:30 — S03 pha1.** SC3+4=7, DP chọn Aw6/1. Bấm ô COR1(6), COR2(1), chỉ hệ số/giờ và Cost=delay×unit_rate/60. Tổng surrogate11998,2 khác Cost cuối13706,2 vì B01 được xếp20:00 trong pooled nhưng21:00 trong lịch cuối, thêm1708.
4. **3:30–4:30 — S03 pha2.** Kéo bước baffles, giải thích quota không thỏa <Kn bị loại. COR1 còn(3,3), COR2 có(0,1)/(1,0). Tập baffles không tự bao phủ mọi weak composition.
5. **4:30–5:30 — S03 pha3.** Đường chọn thỏa tổng từng kỳ(3,4). Bấm đường khác xem vi phạm(4,3). J=Cost+L=13712,2 với α=β=1. Đồ thị là dựng lại từ trace; min trong tập sau pha1/2 không là tối ưu toàn bộ miền.
6. **5:30–6:30 — Đánh đổi.** Đổi chỉ tiêu Cost rồi TD/AD. S03 E-MIT giảm Cost nhưng TD347 lớn hơn237 của Rate/Need*. Oracle nhỏ J13042,87,gap669,33. Có thể mở S01 để cho thấy Cost0 nhưng J E10>Rate8.
7. **6:30–7:15 — S05.** Không có ứng viên E-MIT, không nói cả bài toán vô nghiệm. Vẫn có đối chứng; không lấy đối chứng gắn nhãn E-MIT. Baffles/miền pha1 giới hạn phương pháp.
8. **7:15–8:30 — S06.** Bốn hành lang184chuyến, số đếm tham chiếu Bảng4, chi tiết tổng hợp. Tua22:00: Ct48,D24,tồn đầu56,CTOT48,tồn cuối32. Đổi đồ thịL thấy E282 lớn hơn118/120; không che kết quả bất lợi.
9. **8:30–9:30 — Kiểm chứng và câu hỏi.** Mở ma trận đối chiếu, PDF local và verifier. Nêu (5) ceiling; (7) strict so với bảng; (12) kể phục hồi là quy ước có căn cứ; Fctl toàn bộ input và Need* bổ sung. Không nhận tái lập Bảng5 hoặc giống code C chưa công bố.
10. **9:30–10:00 — Hồ sơ.** Xuất JSON có inputSHA, exact fractions, trace và validation. Nếu hỏi thử quota, mở sandbox riêng S02(3,0), nêu đây là đánh giá phương án người dùng, không đổi nghiệm E-MIT.

Khi thao tác chậm, bỏ sandbox hoặc S01 để giữ thời lượng; không bỏ phần giới hạn dữ liệu và phạm vi tối ưu. Dùng mốc nhảy/tua để tránh chờ hoạt ảnh. Máy bay là ký hiệu CTOT, không phải radar giám sát thực tế.
