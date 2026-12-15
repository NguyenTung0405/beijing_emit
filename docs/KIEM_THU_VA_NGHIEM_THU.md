# Kiểm thử và nghiệm thu phiên bản Bắc Kinh

Ngày 14/10/2026, phiên bản `equations-v1 / 0.1.1`. Bản cục bộ đã có đủ nhóm chức năng Bắc Kinh trong miền hỗ trợ đã công bố. Mức nghiệm thu là hiện thực và kiểm chứng theo hồ sơ công thức/quy ước đã chốt; chưa phải tái lập nguyên bộ dữ liệu hoặc mã C của Huang.

## Kết quả và bằng chứng

27 bài unittest qua, không lỗi hoặc thất bại trong lần chạy cuối. Bao gồm 40 bài toán nhỏ sinh với seed 2019, oracle đủ tập quota, tính tay 5 chuyến, Figure 4/6, MIT ceiling và Table 2, quota 0, biên kỳ, đổi đầu vào, tamper CTOT/cost, Rate có lịch khả thi nhưng chọn sai quy tắc, và giới hạn tìm kiếm. API unittest khởi động HTTP server thật, tính hai input và xác nhận hash/chi phí đổi, xử lý lỗi JSON/ràng buộc và kiểm tra đường dẫn/origin.

Bằng chứng nằm trong `evidence/unittest.txt`, `summary.json`, `api-smoke.json`, `api-run-*.json`, `run-*.json`, `inputs/*.json`, `source-manifest.json`. Các kết quả này được tính bằng audit/API từ input hiện tại; web không đọc chúng làm solver. File API có phiên bản, SHA-256 input và thời gian tính; manifest lưu SHA-256 nguồn.

UI được kiểm tra qua trình duyệt in-app thực tế trên Windows: tính mới, Play/Pause, tua đến 21:00 đúng biên kỳ, Reset, bấm máy bay, tìm chuyến, đổi baseline, sửa JSON làm stale, nhập JSON, xuất JSON, lỗi quota và tập ứng viên rỗng, hai cột paper/tính mới. `ui-smoke.json` lưu quan sát. Ở viewport thực tế 698px, document width bằng viewport, không tràn ngang trang; các bảng có vùng cuộn riêng. Chưa thử mọi trình duyệt/kích thước thiết bị.

Launcher `CHAY_WEB.ps1` đã chạy và health endpoint trả `ok` mà không cần đặt PYTHONIOENCODING. Python hệ thống được kiểm tra là 3.14.7; có đường chạy Python bundled trên máy này. Lỗi CP1252 ở thông báo khởi động đã được sửa bằng thông báo ASCII, không thay đổi model.

Ảnh `ui-simulation.jpg`, `ui-verification.jpg`, `ui-paper.jpg` là bằng chứng giao diện. Ảnh phóng lớn `eq5-detail.png` xác nhận ceiling (5). Hồ sơ JSON tải trong lần thử trước khi sửa ceiling có thể còn ở Downloads với phiên bản 0.1.0; không dùng đó làm bản nghiệm thu. Bằng chứng bàn giao trong thư mục này đã tính lại theo 0.1.1.

## Nghiệm thu từng giai đoạn

| Mốc | Đã hoàn thành | Căn cứ paper | Đã kiểm tra | Giới hạn và điều cần hiểu để báo cáo |
|---|---|---|---|---|
| 1 | Dự án Git riêng, đọc tài liệu, ma trận và 6 fixtures | §2–4, Table 4–5, Figure 4/6 | Ảnh công thức/pseudocode và số đếm 184 | Mâu thuẫn nội bộ đã được chốt; không dùng bản in lỗi như code chạy được |
| 2 | RBS, MIT/slot, chi phí/L, DP/baffles/graph và trace | (5–14), Algorithms 1–2, §4.3 | Tính tay, Figures 4/6, scalar oracle và path oracle | Pha 1 cost surrogate; tập ứng viên hạn chế; pha 3 không có pseudocode đủ để đối chiếu code tác giả |
| 3 | Bộ kiểm chứng riêng, oracle toàn tập nhỏ và tamper | (1–12), (15), miền (7) | 40 ca random nhỏ; kiểm tra phép tính và lựa chọn, giới hạn resource | Hai code có thể cùng sai đặc tả; cần lớp rà soát PDF, minh họa bởi hiệu chỉnh ceiling |
| 4 | Rate/Need bổ sung, raw/rounding trace, Table 4/5 tách cột | §6.2, Tables 4–5 | Oracle độc lập quy tắc baseline và lịch, giữ nguyên demand | Không có flight-level gốc; không ép khớp phần trăm; ILP chỉ là cột công bố |
| 5 | Đủ 4 màn hình, hoạt ảnh đồng bộ CTOT, bảng/biểu đồ/nhập/xuất | Figure 2 và §3.1; V3/Brief về UI | E2E qua trình duyệt thật, lỗi và stale state | Cổng là quy ước 6 phút hình ảnh, không phải entry time; chưa thử tất cả môi trường |
| 6 | Hướng dẫn Windows, ví dụ tính tay, trình diễn 8 phút, câu hỏi GVHD | Hồ sơ đã chốt + bằng chứng hiện thực | Launcher, unittest, API, UI và ảnh | Chưa diễn tập trực tiếp cùng người dùng/GVHD; cần thực hiện trước buổi báo cáo |

## Kết quả mới giữ nguyên từ đầu vào công khai

| Fixture | Quota E-MIT theo hành lang | Cost | TD phút | AF | L | Oracle toàn tập |
|---|---|---:|---:|---:|---:|---|
| balanced | [1] / [2] | 0 | 0 | 0 | 10 | 3 ma trận; gap objective=2 |
| hand | [2] / [1] | 506,133333 | 146 | 3 | 8 | 3 ma trận; gap=0 |
| recovery | [3,3] / [0,1] | 13706,2 | 347 | 7 | 6 | 6 ma trận; gap=669,333333 |
| zero | [0] / [0] | 19104 | 105 | 2 | 25 | 1 ma trận; gap=0 |
| baffle-empty | Không có node/đường trong tập paper | — | — | — | — | Ngoài tập paper có một ma trận khả thi |
| huang synthetic | [8,10] / [1,9] / [13,5] / [2,4] | 930942,264648 | 7339,25 | 164 | 282 | 406800 ma trận, chưa liệt kê toàn tập |

Các fixture có lịch E-MIT đều qua kiểm tra khả thi, tính toán, phase-1 lựa chọn và phase-3 min trong tập ứng viên. Với baffle-empty, kiểm tra lịch E-MIT báo chưa có chứng cứ vì không có lịch; oracle độc lập xác nhận tập ứng viên rỗng. Baselines vẫn qua.

Ca Huang: Rate cost≈940406,27, Need bổ sung≈940485,77 (xem JSON để lấy giá trị đầy đủ); E-MIT cost thấp hơn nhưng L=282 cao hơn Rate118 và Need120. Không khẳng định thắng mọi metric.

Sửa A02 ở ca hand từ 0 lên20 khách quan trọng làm E-MIT đổi quota từ 2/1 sang3/0. Cost E-MIT=1312,8, TD=196, AF=4, L=10; Rate/Need giữ 2/1 có cost1472,8, TD146, AF3, L8. Đây là ví dụ cost thấp hơn nhưng chậm và biến động cao hơn, phát sinh từ input mới chứ không phải đáp án mẫu.

## Những gì chưa được xác nhận

- Tái lập chính xác Cost/AF/TD/AD hoặc quota Table 5 từ dữ liệu cấp chuyến gốc; cần dữ liệu tác giả để đối chiếu tương đương.
- Global optimum của ca Huang: oracle chỉ kiểm chứng hết tập ứng viên cố định, toàn tập vượt giới hạn 50.000 ma trận. Không dùng “Đạt” trong kiểm tra khả thi để suy ra global optimum.
- Giống code C/chi tiết [30] từng dòng, calibration L thành workload thực, tiền tệ chi phí và thời gian bay ETOT→sector.
- Đầu vào ngoài miền ΣK_n=C_n, τ/K_n≥109 giây hoặc quá giới hạn tài nguyên; chương trình từ chối/báo trạng thái, không tự nới mô hình.
- Triển khai TSN TMC, map AIP, sector-entry thực hoặc quỹ đạo 4D.
- Diễn tập cùng người dùng, phản biện của GVHD và chạy trên các máy khác. Tài liệu đã sẵn để thực hiện; không đánh dấu các hoạt động này đã làm.
