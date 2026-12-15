# Nhật ký phiên bản

## Đối chiếu Bảng5 Huang ngày21/10/2026

Thêm lớp đối chiếu riêng quanh solver hiện hữu: tiếp nhận đầu vào có nguồn khai báo, kiểm tra từng ô Bảng4, tính mới và so độ chính xác Bảng5 bằng phân số. Đánh giá quota công bố được tính và kiểm chứng riêng; không thay nghiệm bộ giải. Các điều kiện nguồn/quy ước chưa được xác nhận không thể được mở bằng metadata hoặc số trùng. Có mẫu nhận dữ liệu chưa hoàn chỉnh và lưu file gốc/SHA trong CLI. Tìm thêm nguồn công khai và lưu phản hồi metadata; chưa tìm được benchmark/mã tác giả được xác thực, không tuyên bố chúng không tồn tại.

Sửa lời diễn giải pha3 ở ca chạm giới hạn thành chưa hoàn tất, không kết luận không có đường. Không sửa bốn file lõi, sáu kết quả fixture, hằng ASSETS, các dòng mở story hoặc các vùng story đã khóa. [Chi tiết](DOI_CHIEU_HUANG_2026-10-21.md).

## Thí nghiệm S06 Huang ngày 20/10/2026

Thêm bộ chạy nền 16 ca theo cấu hình Bảng 5, Hình 9 và Hình 10. Mỗi ca giữ đủ 184 chuyến của S06, có SHA đầu vào, kết quả Python, trace và kiểm chứng; xuất JSON/CSV và đồ thị SVG. Có thể chọn điểm trên đồ thị và mở đúng hồ sơ ca trong mô phỏng. Chi tiết paper và giải thích dài được thu vào phần mở rộng.

Thêm benchmark hữu tỷ độc lập, xét đủ 406.800 ma trận quota của ca 24/28 trong miền mô hình hiện tại. Gap E-MIT = 262481/1040; chứng nhận hoàn tất benchmark không đồng nghĩa E-MIT tối ưu toàn cục. Oracle mặc định và giới hạn của solver giữ nguyên. Suy giảm 4/5 kỳ công khai trạng thái chạm giới hạn; 3 kỳ chưa đủ chứng nhận pha 3 độc lập. Không tuyên bố tái lập định lượng Bảng 5 khi thiếu dữ liệu chuyến gốc.

Không sửa bốn file lõi hoặc năm điểm tích hợp `/story` đã khóa. Launcher kiểm tra thêm API/asset Huang để tránh dùng lại server cũ; hằng ASSETS và các dòng mở `/story` giữ nguyên. Hướng dẫn và bằng chứng tại [Huang S06](HUANG_S06_2026-10-20.md).

## 0.1.4-story — 19/10/2026, lớp trình bày ba chương (chưa cắt bản)

Thêm `/story`: trang báo cáo ba chương cho hội đồng — vấn đề (nhu cầu và slot), quy trình (ba pha), kết quả và đánh đổi (so với Rate/Need*), rồi bằng chứng. Cả trang đọc từ đúng một response `/api/run`; không có phép tính nào trong trình duyệt.

Không đổi `model.py`, `solver.py`, `verifier.py`, `scenarios.py`, kết quả sáu fixture, `app_version` hay trang `/` (bản lab). Vì vậy 55 test cũ giữ nguyên; thêm 25 test cho lớp trình bày (id, câu chữ sinh từ hồ sơ, chặn số hard-code, render bằng DOM shim với HTTP thật). Tổng 80 test đạt.

Ba điểm nội dung được chốt trong lần này: nhãn ba pha theo đúng việc chúng làm (DP chia năng lực, không phải tối ưu CTOT); chương 1 kể chuyện **năng lực suy giảm** chứ không phải “nhu cầu vượt năng lực bình thường”; chương 3 lấy **phần trăm thay đổi** làm số chính, chi phí tuyệt đối để cỡ nhỏ vì paper không quy định tiền tệ.

Ảnh chụp Edge headless 1920×1080 và 1366×768 nằm ở `evidence/story-v1/`; đã sửa các lỗi chỉ ảnh mới thấy: chữ “undefined phút”, tiêu đề treo chữ cuối, thanh phân bổ không vẽ (span inline), nhãn Rate/Need* chồng nhau, và chương 1 tràn màn hình 768px.

## 0.1.3-GVHD — 19/10/2026, chờ nghiệm thu Edge

Giữ bốn tệp lõi khoa học và sáu kết quả baseline. Thêm lớp Python giải thích pooled RBS, baffles/đường ứng viên, ledger và hậu kiểm L; endpoint quota thủ công dùng evaluate/verifier hiện hữu. Thêm hai chế độ, bộ chọn subset có ID, năng lực, radar CTOT lớn, timeline, đồ thị chọn kỳ, probe DP, bảng đối chứng và ma trận nguồn. Không dùng công thức/hard-code Gemini để tính nghiên cứu.

Sửa đơn vị tốc độ phát từ mili giây sang phút (elapsed_ms×speed/60000); không đổi CTOT. Bổ sung xóa stale/giữ selection và phương pháp ở cùng thời điểm; export thêm presentation context. Launcher portable được lưu trong dự án, phát hiện server cũ thiếu API và dùng cổng khác.

55tests đạt (40cũ+15mới),13luồng nguồn JS+HTTP và53trạng thái phương pháp–kỳ. Không nghiệm thu Edge bằng tự động sau khi Computer Use bị dừng; không có ảnh mới/console/hitbox/offline Edge thật. Bàn giao checklist và giữ trạng thái chờ nghiệm thu thủ công.

Chưa làm generator vượt fixture, sensitivity nhiều điểm, ILP lớn, quiz/theme switch hoặc thay định nghĩa mô hình. Không triển khai TSN TMC.


## 0.1.1 ngày 14/10/2026

Rà soát ảnh phóng lớn phương trình (5) xác nhận dấu ceiling quanh τ/(2K). Bản đang phát triển trước đó đọc thiếu dấu này, nên test/oracle cũng dùng công thức thiếu ceiling. Người dùng xác nhận sửa hồ sơ theo max(ceil(τ/(2K)), wake), giữ slot τ/K chính xác. Sửa model, oracle độc lập (ceiling bằng phép chia nguyên), test K=7/8/9, giao diện và tài liệu; chạy lại toàn bộ kiểm thử và bằng chứng.

Ví dụ τ60,K8: MIT=4 phút, slot=7,5 phút. Chi phí, CTOT và lựa chọn quota của sáu fixtures không đổi; các giá trị MIT cần được thay thế bằng bản tính 0.1.1.

Sự kiện này cho thấy oracle tách code có thể phát hiện lỗi triển khai nhưng không bảo đảm phát hiện cùng một lỗi đọc đặc tả. Rà soát trực tiếp công thức PDF là một lớp chứng cứ bổ sung, cần giữ cùng unit tests.

Launcher Windows được thử bằng PowerShell không đặt PYTHONIOENCODING: sửa dòng startup sang ASCII để tránh lỗi CP1252. Không thay đổi công thức hoặc kết quả để xử lý lỗi console.

Kiểm tra UI phát hiện hit area của các máy bay chờ chồng nhau, khiến bấm A02 có thể chọn A03. Giãn hàng chờ, hiển thị tối đa bốn icon chờ mỗi hành lang với số còn lại công khai, và chỉ vẽ chuyến hoàn tất gần nhất ở cổng. Đã bấm lần lượt A03/A02 và xác nhận đúng hai hồ sơ riêng. Bảng và bộ đếm vẫn chứa toàn bộ chuyến.
