# E-MIT Beijing v0.1.3-GVHD

**Đối chiếu Bảng5 ngày21/10/2026:** tiếp nhận JSON, kiểm tra nguồn/cấu hình/kiểm chứng riêng, tính mới E-MIT và hậu kiểm quota công bố; không dùng số khớp để tự xác nhận dữ liệu tác giả. [Hướng dẫn đối chiếu](docs/DOI_CHIEU_HUANG_2026-10-21.md) · [Kết quả tìm nguồn](docs/NGUON_HUANG_2026-10-21.md). Chưa xác nhận tái lập định lượng khi chỉ có PDF.

**S06 Huang đã có bộ thí nghiệm ngày 20/10/2026:** ca 24/28, 11 mức năng lực, 4 mức thời gian suy giảm; đồ thị tương tác, mở lại từng ca, xuất SVG/JSON/CSV và benchmark toàn miền quota. Mở `/lab` → tab **06 Đối chiếu Huang**. [Hướng dẫn S06 và kết quả](docs/HUANG_S06_2026-10-20.md). S02/S03 và bốn file lõi giữ nguyên.

**Bản cải tiến mô phỏng tương tác ngày 19/10/2026.** Tự tính từ đầu vào hiện hành bằng Python, debounce 550 ms, chống ghi đè kết quả cũ. Báo cáo kiểm thử và ảnh Edge thực tế: [nghiệm thu tương tác](docs/NGHIEM_THU_TUONG_TAC_2026-10-19.md). Kiểm tra headless và ảnh không thay thế việc người dùng xác nhận trải nghiệm trình chiếu trực tiếp.

Phát triển từ v0.1.2-ui, giữ nguyên byte model.py, solver.py, verifier.py, scenarios.py và kết quả sáu fixture. Backend khoa học vẫn ghi equations-v1 / 0.1.2; lớp ứng dụng ghi app_version=0.1.3-GVHD. Chưa triển khai TSN TMC hoặc hosting.

## Mở trên Windows

1. Giải nén ZIP vào thư mục mới và giữ thư mục beijing_emit.
2. Nhấp đúp **MO_WEB.cmd trong thư mục beijing_emit**. Trong workspace đã sắp xếp, code/MO_WEB.cmd cũng gọi cùng launcher hiện tại.
3. Trình duyệt mở URL localhost in trong cửa sổ lệnh. Giữ cửa sổ đó khi dùng, Ctrl+C để dừng. Launcher mở thẳng **`/story`** — trang báo cáo ba chương; bản kỹ thuật sáu tab vẫn ở `/` (xem [hướng dẫn trang báo cáo](docs/STORY_3CHUONG.md)).
4. Cần Python3.10+ trên PATH hoặc Python bundled của Codex. Không cần npm, Internet hoặc Python package ngoài thư viện chuẩn để mở ứng dụng.

Launcher kiểm phiên bản/API và asset trước khi dùng lại server. Nếu cổng8766 thuộc server cũ, thử cổng tiếp theo; không dừng tiến trình khác. Nếu trình duyệt không tự mở, sao chép URL được in. Không mở trực tiếp web/index.html vì cần backend Python.

Chạy bằng PowerShell từ thư mục **chứa beijing_emit**:

```powershell
python -m beijing_emit.server --port 8766
```

Server bản cũ cần được dừng bằng Ctrl+C và chạy lại để nhận API mới. Launcher mở `/story` (báo cáo ba chương); bản mô phỏng kỹ thuật ở `/` hoặc `/lab` — cùng một lõi, cùng một API. Khi báo cáo dùng Edge 100%/F11 và [checklist trực tiếp](docs/CHECKLIST_EDGE_TUONG_TAC_2026-10-19.md).

## Học và trình diễn

- Khám phá: chọn tập con chuyến từ preset/từng hành lang-kỳ, ID giữ/loại và năng lực. Đầu vào hợp lệ tự gọi backend; CTOT/Cost/J chỉ xuất hiện sau lần tính mới và có SHA truy vết.
- Mô phỏng: radar sơ đồ theo CTOT, chọn chuyến, timeline ETOT→CTOT, Play/Pause/Reset/1×/5×/15×/30× và nhảy mốc. Chưa có giờ vào sector thực/quỹ đạo4D.
- Học ba pha: ô v_i^j dựng lại pooled RBS phía Python; bảng V/backtrack; bước baffles/lý do loại; đồ thị ứng viên và tổng quota từng đường. Xem đường khác không đổi nghiệm solver.
- Đối chứng: sáu chỉ tiêu/chênh/tỷ lệ do Python trả về, kể cả E-MIT thua; hậu kiểm L trên quota cố định và oracle nhỏ.
- Sandbox quota: Python+verifier đánh giá phương án người dùng, inputSHA/quotaSHA riêng. Sửa quota xóa đầu ra sandbox cũ; không gọi là quota E-MIT tối ưu.
- Kiểm chứng/Đối chiếu: verifier độc lập, trace, số tác giả riêng, PDF local, báo cáo25điểm và cột diễn giải thận trọng.

[Kịch bản GVHD8–10phút](docs/TRINH_DIEN_GVHD_V013.md) · [Nguồn và giới hạn](docs/NGUON_DU_LIEU_VA_GIOI_HAN.md) · [Biên bản bàn giao](docs/NGHIEM_THU_V013.md) · [Kế hoạch](docs/KE_HOACH_V013.md).

## Kiểm thử và bằng chứng

```powershell
python -m unittest discover -s beijing_emit/tests -v
python -m beijing_emit.gvhd_audit --output-dir evidence/v013-recheck
```

Bộ kiểm thử gốc **55/55 đạt**, có bổ sung kiểm tra tự tính và audit; số lượng cuối và log nằm trong hồ sơ nghiệm thu tương tác. Các bài JS cần Node trên PATH; Node chỉ cần cho kiểm thử. gvhd_audit yêu cầu Node để chạy đầy đủ. Dùng output-dir mới khi tái chạy để giữ chứng cứ phát hành.

DOM shim kiểm tra trạng thái với HTTP thật. Kiểm tra Edge cài tại máy dùng engine thật ở chế độ headless; ảnh, thao tác, console và giới hạn kiểm tra nằm trong `evidence/interactive-2026-10-19/browser`. Không gọi headless là nghiệm thu thủ công của người dùng.

Bằng chứng ở evidence/v0.1.3-GVHD: api-regression.json; display-proof.json53trạng thái phương pháp–kỳ; pooled-COR1/COR2.json; manual-hand-*.json; frontend-source-check.json; unittest.txt; automated-acceptance.json.

[Báo cáo khoa học mới](docs/KIEM_CHUNG_KHOA_HOC_2026-10-19.md) · [Nghiệm thu tương tác](docs/NGHIEM_THU_TUONG_TAC_2026-10-19.md).

## Baseline và giới hạn

Tag v0.1.2-ui và ZIP ở BAN_LUU/v0.1.2-ui trong workspace giữ nguyên. ZIP v0.1.3 không ghi đè chúng. Rollback bằng bản baseline giải nén riêng. Gói portable mới không chứa Git history hoặc ZIP các phiên bản trước.

Giữ quy ước: (5)ceiling; (7)strict; slotτ/K chính xác; L kể phục hồi; Fctl toàn input/đuôi nhu cầu0; Need-based* bổ sung; tie mã chuyến. Paper có bất nhất cần công bố. S03 không đạt oracle toàn tập; S05 tập rỗng không kết luận mọi lịch bất khả thi; S06 synthetic184chuyến tham chiếu Bảng4, không tái lập Bảng5/ILP. Đổi lõi cần phê duyệt riêng.

Đã có sensitivity nhiều điểm cho S06 và benchmark độc lập toàn miền quota trong mô hình hiện tại. Chưa triển khai generator vượt fixture, ILP nguyên bản Huang, DP trường hợp đặc biệt, tái tối ưu L khác hoặc quiz/theme switch. Giới hạn tìm kiếm hiện hành được giữ và hiển thị rõ.

Hồ sơ trước: [rà soát0.1.2](docs/RA_SOAT_2026-10-15.md), [UI0.1.2-ui](docs/UI_BAI_TOAN_2026-10-16.md). Đây là lịch sử, không là bằng chứng UI mới. review_audit cần ZIP0.1.1 trong BAN_LUU/v0.1.1 hoặc cạnh dự án nếu muốn chạy lại tiện ích lịch sử từ bản portable.
