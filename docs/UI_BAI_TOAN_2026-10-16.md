# Hoàn thiện giao diện bài toán Bắc Kinh — 16/10/2026

Bản bàn giao `v0.1.2-ui` phát triển từ v0.1.2, commit `947257edf81bbf82cf705c6779681aff9c074c36`. Giữ nguyên tag và ZIP v0.1.2. Chỉ phục vụ chạy cục bộ trên Windows, chưa mở rộng sang TSN TMC.

## Cơ sở và phạm vi sửa

Yêu cầu trực tiếp trong tệp pasted text cho phép triển khai giao diện theo hai ghi chú. `NOTE_CODEX_LAM_RO_BAI_TOAN_MO_PHONG_V012.md` là đặc tả chính về đại lượng và nghiệm thu; `NOTE_CODEX_THEM_KHOI_TOM_TAT_BAI_TOAN_UI.md` là tham khảo bố cục. SHA-256 của hai tài liệu được lưu trong `evidence/ui-problem-2026-10-16/baseline.json`.

Các điểm cần sửa đã có đủ cơ sở từ dữ liệu và sổ kỳ hiện hữu:

- Thiếu Cₙ trên màn hình chính và trước khi tính: bổ sung bốn thẻ đầu vào cùng kỳ đang xét.
- Tổng Fctl dễ bị hiểu thành nhu cầu một kỳ: đổi nhãn, đếm Dₜ trực tiếp từ ETOT thuộc khoảng nửa kín `[tτ, (t+1)τ)`.
- Quota, CTOT cả kỳ và trạng thái tại đồng hồ dễ bị lẫn: tách nhãn, nêu rõ CTOT lũy kế, đang chờ, CTOT cả kỳ và tồn cuối kỳ.
- Thiếu mốc bình thường trên biểu đồ: thêm Cₙ và nền phân biệt kỳ suy giảm với giai đoạn trở lại Cₙ.
- JSON lỗi cú pháp có thể để lại phần tóm tắt đầu vào cũ: xóa số cũ, vô hiệu hóa kết quả và yêu cầu sửa/tính lại.

Các cải tiến trình bày đã thực hiện gồm thanh tỷ lệ, câu giải thích động, điều khiển chọn kỳ, giữ đồng hồ khi đổi phương pháp và thông báo đồng hạng. Bảng phân tích chi phí từng phương án quota là gợi ý tùy chọn trong ghi chú; chưa thêm màn hình mới cho mục này. Bằng chứng lựa chọn và trace ba pha vẫn ở tab Kiểm chứng.

Không sửa cách hiểu Huang, công thức (5)/(7)/(12), DP, tập baffles, pha 3, RBS, đối chứng, hàm mục tiêu, verifier hoặc các fixture. `model.py`, `solver.py`, `verifier.py`, `scenarios.py` khớp từng byte với mốc đã ghi. `server.py` chỉ bổ sung phục vụ tệp giao diện `/problem.js`.

## Cách đọc màn hình khi báo cáo GVHD

1. Chọn S02, chưa bấm Tính: bốn thẻ cho thấy bình thường Cₙ=7, nhu cầu mới Dₜ=5, năng lực kỳ này Cₜ=3, chênh lệch +2. Năng lực 7 là khả năng, không phải có 7 chuyến đến.
2. Đọc câu giải thích ngay dưới thẻ: Dₜ không vượt Cₙ, nhưng vượt Cₜ. Đầu vào chưa tính được ghi rõ, chưa kết luận tồn đọng từ phép trừ này.
3. Bấm Tính: dải liên kết cho thấy Cₜ → tổng quota → RBS/CTOT → αCost+βL và chỉ tiêu toàn Fctl. Cột hành lang có Kₙ, nhu cầu mới, quota, CTOT cả kỳ, tồn cuối kỳ, MIT và độ dài slot riêng.
4. Phát hoặc tua: thẻ đầu vào đổi theo kỳ; CTOT lũy kế và số đang chờ đổi theo đồng hồ. Các chỉ tiêu cả kỳ không biến thành số đã xảy ra tại đồng hồ.
5. Chọn kỳ 2 của S02: năng lực trở lại 7 từ 21:00, nhu cầu mới bằng 0, nhưng còn hai chuyến tồn đầu kỳ. Đây là ví dụ dễ giải thích vì sao chênh lệch Dₜ−Cₜ khác tồn đọng.
6. Chọn S03 để xem đánh đổi: E-MIT có Cost thấp hơn nhưng TD/AD cao hơn Rate/Need; bảng vẫn đánh dấu cam. S02 ghi rõ đồng hạng, không chứng minh E-MIT vượt trội.
7. Chọn S06 rồi tua tới 22:00 và xem biểu đồ phía dưới. Năng lực đã trở lại Cₙ không đồng nghĩa hàng chờ đã hết. T_rec vẫn là chỉ tiêu hồi phục theo lịch slot đã tính.

Thanh tỷ lệ chỉ dùng chung thang số để giúp so sánh bốn thẻ. Không biểu diễn số máy bay thật trong sector. Hoạt ảnh giữ quy ước sáu phút hình ảnh trước CTOT và hoàn tất tại CTOT; chưa có thời điểm thực tế vào sector hay quỹ đạo 4D.

## Đối chiếu số liệu

Các dòng dưới dùng E-MIT, đầu mỗi kỳ; CTOT và tồn cuối kỳ lấy nguyên từ kết quả solver. Dₜ được đếm độc lập từ ETOT đầu vào.

| Kịch bản, giờ | Cₙ | Dₜ mới | Cₜ | Dₜ−Cₜ | Tồn đầu kỳ | CTOT cả kỳ | Tồn cuối kỳ |
|---|---:|---:|---:|---:|---:|---:|---:|
| S02, 20:00 | 7 | 5 | 3 | +2 | 0 | 3 | 2 |
| S02, 21:00 | 7 | 0 | 7 | −7 | 2 | 2 | 0 |
| S03, 20:00 | 7 | 5 | 3 | +2 | 0 | 3 | 2 |
| S03, 21:00 | 7 | 4 | 4 | 0 | 2 | 3 | 3 |
| S03, 22:00 | 7 | 1 | 7 | −6 | 3 | 4 | 0 |
| S06, 20:00 | 48 | 56 | 24 | +32 | 0 | 24 | 32 |
| S06, 21:00 | 48 | 52 | 28 | +24 | 32 | 28 | 56 |
| S06, 22:00 | 48 | 24 | 48 | −24 | 56 | 48 | 32 |

S02 theo hành lang:

| Hành lang | Kₙ | Dᵢ,ₜ mới | Quota | CTOT cả kỳ | Tồn cuối kỳ | MIT | Slot |
|---|---:|---:|---:|---:|---:|---:|---:|
| COR1 | 4 | 3 | 2 | 2 | 1 | 15 phút | 30 phút |
| COR2 | 3 | 2 | 1 | 1 | 1 | 30 phút | 60 phút |

Tổng quota=3=Cₜ. Cost=7592/15≈506,13; TD=146 phút; AF=3; AD=146/3≈48,67 phút; L=8; J=7712/15≈514,13. Ba phương pháp đồng hạng trong ca này. S03 có 10 chuyến toàn Fctl nhưng chỉ 5 chuyến mới trong kỳ đầu.

`expected-display-values.json` ghi chi tiết **53 trạng thái phương pháp–kỳ** của cả sáu kịch bản, gồm từng hành lang. Dữ liệu đếm bằng `Fraction` được đối chiếu với sổ kỳ. Kiểm thử JS gọi đúng hàm `problemSnapshot` dùng trên web, so với ETOT và sổ kỳ của từng phương pháp có lịch hợp lệ.

## Kiểm thử và bằng chứng

Thư mục riêng: `evidence/ui-problem-2026-10-16/`. Không ghi đè bằng chứng các phiên bản trước.

| Lớp kiểm tra | Kết quả và bằng chứng |
|---|---|
| Toàn bộ kiểm thử | 40 bài đạt, 0 lỗi, 0 thất bại, 0 bỏ qua; `unittest.txt` |
| Cú pháp JS | `node --check web/app.js` và `web/problem.js` đạt |
| Cấu trúc trang | Kiểm tra ID duy nhất và ID được JS tham chiếu nằm trong bộ kiểm thử đầy đủ |
| HTTP thật | `/problem.js` trả 200, MIME JavaScript; sáu POST `/api/run` tại cổng QA 8767 |
| Hồi quy tính toán | Toàn bộ mảng `results` của sáu API response bằng v0.1.2, gồm lịch, quota, chỉ tiêu, trace và trạng thái; `api-regression.json` |
| S05 tập rỗng | Giữ báo E-MIT chưa có lịch/chưa đủ chứng cứ; các đối chứng còn hợp lệ. Không biến thành pass hoặc tự tạo lịch |
| Trình duyệt | Microsoft Edge trên Windows, viewport nội dung 1920×1080; S02, S03, S06 trực tiếp; `ui-observations.json` |
| Tương tác | Phát qua biên kỳ, tạm dừng, tua chính xác, chọn kỳ, bấm A02, đổi Rate giữ cùng thời điểm, sửa JSON và tính lại; chọn lại S02 gốc sau thử nghiệm |

Khi đổi Rate ở S03, đồng hồ giữ 20:18; hồ sơ A02 đổi CTOT20:20→20:30 và delay12→22 phút. Khi phát S06 qua biên kỳ, bốn thẻ tự đổi; tạm dừng đưa nút về Phát và dừng đồng hồ. Tab Kiểm chứng/trace và Đối chiếu Huang còn hoạt động.

Thử nghiệm sửa đầu vào được lưu riêng, ghi rõ **TEST UI**, không phải fixture nghiên cứu: BJ1101 ETOT0→60 trong bản sao S06. Tổng vẫn 184 nhưng Dₜ kỳ đầu đổi56→55, gap32→31 ngay trước tính. Sau tính mới, SHA bắt đầu `40fa9fe38f57`, tổng quota24, CTOT cả kỳ23, tồn cuối kỳ32. Trường hợp này xác nhận gap31 không bị hiển thị thành backlog32 và quota24 không bị thay thành CTOT23. `edited-input-test-only.json` và `api-edited-input-test-only.json` chỉ là bằng chứng thao tác. Sáu fixture gốc không đổi.

Với JSON lỗi cú pháp `{`, thẻ chuyển thành dấu —, khóa chọn kỳ, ẩn kết quả cũ. Phần xem trước chỉ kiểm tra đủ cấu trúc để trình bày; chưa được coi là kiểm chứng mô hình. Backend vẫn kiểm tra đầu vào khi tính.

### Ảnh trước và sau

Ảnh chụp trực tiếp bằng chức năng Capture screenshot của Edge DevTools, không sửa ảnh. Cùng viewport nội dung 1920×1080; ảnh trước dùng DPR2 nên tệp3840×2160, ảnh sau dùng DPR1 nên tệp1920×1080. Không dùng hai kích thước pixel này để suy ra thay đổi tỷ lệ bố cục.

- [Trước: S02 v0.1.2](../evidence/ui-problem-2026-10-16/before-s02-1920.png)
- [Sau: S02 chưa tính](../evidence/ui-problem-2026-10-16/after-s02-preview-1920.png)
- [Sau: S02 đã tính](../evidence/ui-problem-2026-10-16/after-s02-1920.png)
- [Sau: S03 chọn A02, hiển thị đánh đổi](../evidence/ui-problem-2026-10-16/after-s03-1920.png)
- [Sau: S06 trở lại Cₙ lúc22:00](../evidence/ui-problem-2026-10-16/after-s06-recovery-1920.png)
- [Sau: biểu đồ S06](../evidence/ui-problem-2026-10-16/after-s06-chart-1920.png)

Ở viewport nghiệm thu, bốn thẻ, sơ đồ máy bay, điều khiển và bảng đối chứng ở màn hình đầu. Biểu đồ theo kỳ và bảng chuyến được xem bằng cuộn. Khi trình chiếu trên màn hình vật lý1920×1080, dùng F11 để dành toàn bộ chiều cao cho trang; thanh trình duyệt hoặc taskbar có thể làm vùng nội dung thấp hơn viewport nghiệm thu.

## Tệp thay đổi

| Tệp | Vai trò |
|---|---|
| `web/index.html` | Khối bài toán, nhãn và liên kết kết quả |
| `web/styles.css` | Thẻ số, màu trạng thái, bố cục desktop |
| `web/app.js` | Cập nhật theo đầu vào/kỳ/phương pháp, nhãn hành lang và biểu đồ |
| `web/problem.js` mới | Hàm thuần trình bày: đếm ETOT và đọc năng lực kỳ; không lập lịch |
| `server.py` | Chỉ thêm đường dẫn tĩnh `/problem.js` |
| `tests/test_problem_view.py` mới | Đối chiếu JS, biên kỳ, sửa đầu vào, SHA lõi khoa học |
| `tests/test_api.py` | Kiểm tra phục vụ asset mới |
| `README.md`, tài liệu này | Hướng dẫn dùng và bằng chứng |
| `evidence/ui-problem-2026-10-16/` mới | Ảnh, kết quả chạy thật, hồi quy và manifest |

## Cách mở và giới hạn còn giữ

Từ thư mục `code`, chạy:

```powershell
python -m beijing_emit.server --port 8766
```

Nếu server bản cũ đang chạy, Ctrl+C trong đúng cửa sổ PowerShell đó rồi chạy lại, sau đó tải lại trang. Cần khởi động lại để nhận đường dẫn `/problem.js` mới. Cổng QA8767 dùng riêng trong nghiệm thu; không dừng server8766 có sẵn của người dùng. Không triển khai online.

Tái chạy bộ kiểm thử bằng `python -m beijing_emit.audit --output-dir evidence/ui-problem-recheck` từ `code`. Các bài kiểm thử JS cần Node trên PATH; ứng dụng không cần npm hoặc thư viện ngoài Python chuẩn.

Giữ nguyên các giới hạn đã công bố: dữ liệu từng chuyến của S06 là tổng hợp; thiếu Fctl/giờ/loại tàu bay/hành khách gốc để tái lập chính xác Cost/AF/TD/AD Bảng5. Need-based* vẫn ghi quy ước bổ sung. Không khẳng định tối ưu toàn cục trên dữ liệu lớn hoặc E-MIT luôn tốt hơn. Phục hồi năng lực và hết tồn đọng là hai sự kiện khác nhau.

Nghiệm thu trực tiếp tập trung Edge/Windows và viewport1920×1080; chưa xác nhận các trình duyệt hay tỷ lệ phóng đại khác. Các thông báo do extension có sẵn trong Edge không dùng làm bằng chứng lỗi solver; không khẳng định console toàn trình duyệt sạch. Không thay cấu hình extension của người dùng.
