# Kế hoạch v0.1.3-GVHD — 19/10/2026

Đặc tả chính: DAC_TA_CODEX_E_MIT_V013_GVHD_TUONG_TAC_GEMINI.md. Phát triển trên checkout hiện tại sau mốc v0.1.2-ui; tag0386eb1 và ZIP nghiệm thu giữ bất biến. Bản bảo trì a33e837 chỉ đổi README và vị trí ZIP cho review_audit.

## Thứ tự và ranh giới khoa học

1. Đối chiếu PDF gốc, báo cáo 25 điểm và mã. Kiểm chứng lại số S01/S03/S05 và surrogate S03 bằng backend/oracle; không mặc định báo cáo đúng. Phân biệt lời paper, hiện thực có căn cứ và quy ước bổ sung.
2. Đóng băng từng byte model.py, solver.py, verifier.py, scenarios.py. Không đổi Fctl, (5)/(7)/(12), baffles, RBS, tie-break hay Rate/Need*. Mọi đề nghị đổi định nghĩa phải xin phê duyệt riêng, không chặn phần giao diện độc lập.
3. Bổ sung module giải thích phía Python gọi đúng hàm hiện hữu: lịch pooled RBS theo ô v_i^j, chi phí từng chuyến, bước baffles/loại quota và đồ thị ứng viên nhỏ. Đồ thị dựng lại từ trace phải ghi rõ phạm vi, không giả làm bản ghi từng thao tác nội bộ solver.
4. Giao diện học/nghiên cứu, chọn tập con chuyến thật và năng lực kỳ, đầu vào dẫn xuất công khai. Mọi sửa đầu vào vô hiệu hóa kết quả/trace cũ; CTOT/Cost/J chỉ sau backend tính mới. Chọn lại preset trả fixture gốc.
5. Radar sơ đồ lớn theo CTOT, chọn chuyến liên kết lịch/RBS, điều khiển đồng bộ, biểu đồ kỳ có carry-in và bảng đối chứng/trade-off. Giữ số liệu paper riêng và không dùng phép tính hay mảng số Gemini.
6. Nghiệm thu hồi quy đủ6 fixture và40 tests cũ, thêm kiểm tra giải thích/đầu vào dẫn xuất/stale/API; Edge Windows1920×1080 và1366×768, offline, thao tác và ảnh thật. Chỉ đánh dấu đã kiểm tra khi có bằng chứng.

## Phạm vi ưu tiên

P0: hai chế độ, radar/đồ thị đồng bộ, subset chuyến theo hành lang/kỳ với ID giữ/loại, sửa năng lực có kiểm tra, giải thích DP/baffles/pha3 S02/S03, verifier và provenance.

P1 có thể thực hiện khi P0 ổn: hậu kiểm L có/không phục hồi trên quota cố định và oracle nhỏ đã có. Generator chuyến vượt fixture, tái tối ưu theo L khác, sensitivity nhiều điểm và sandbox quota chỉ làm khi có kiểm chứng đầy đủ; nếu không, ghi rõ chưa triển khai. Không tạo nút giả.

P2: không ưu tiên quiz/theme/phát hành HTML offline độc lập; web vẫn chạy bằng server Python cục bộ và tài nguyên local.

## Rủi ro và bằng chứng cần giữ

- CTOT không phải giờ cắt biên sector; 6phút hình ảnh chỉ là cửa sổ hoạt ảnh.
- (7) strict so với bảng/Algorithm1; (12) chuyển về K_n; Fctl toàn bộ chuyến; Need-based*; tính bao phủ baffles và tối ưu giới hạn cần hiển thị công khai.
- Pha1 surrogate không phải Cost cuối. Node/edge của hình dựng lại không chứng minh giống source C chưa công bố.
- S03 phải ghi gap oracle, S01 không che J kém hơn, S05 tập ứng viên rỗng không kết luận toàn bài toán bất khả thi, S06 synthetic184 chuyến không tái lập Bảng5.
- Đầu vào/resource limit và schema phải được backend kiểm tra. Khi chưa tính, không giữ đồ thị có số của lần trước.

## Tệp dự kiến

- Giữ nguyên bốn tệp lõi khoa học và fixture/evidence cũ.
- Sửa server.py chỉ cho giao tiếp/phiên bản, phục vụ asset và endpoint giải thích; result của solver không sửa.
- Thêm teaching.py (giải thích), research_notes.py nếu cần (truy vết học thuật); tests mới.
- Mở rộng web/app.js/index.html/styles.css và thêm web/academy.js cùng module thuần hỗ trợ chọn chuyến. Giữ các chức năng import/export/kiểm chứng hiện có.
- docs/references/v013 lưu nguyên bản ba tài liệu được cung cấp; docs/NGUON_DU_LIEU_VA_GIOI_HAN.md và báo cáo nghiệm thu/changelog/trình diễn.
- evidence/v0.1.3-GVHD: baselineSHA, hồi quy, API, numerical proof, ảnh và nghiệm thu. ZIP mới trong BAN_LUU/v0.1.3-GVHD, không ghi đè ZIP cũ.

## Bàn giao

Tag/commit v0.1.3-GVHD, ZIP+SHA256+acceptance, hướng dẫn mở hiện tại, kịch bản báo cáo8–10phút, danh sách P0/P1/P2 đã/chưa làm và giới hạn. Chưa triển khai TSN TMC hoặc hosting.
