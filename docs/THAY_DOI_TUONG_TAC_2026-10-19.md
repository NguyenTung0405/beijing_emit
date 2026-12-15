# Bàn giao cải tiến mô phỏng tương tác — 19/10/2026

Ứng dụng được sửa trực tiếp trong v0.1.3-GVHD. Màn hình kỹ thuật ở `/` hoặc `/lab`; launcher vẫn mở `/story` theo yêu cầu giữ nguyên lớp trình bày của người dùng. Cả hai dùng cùng backend Python. Không có bản demo hay solver mới.

## File của đợt cải tiến này

| File | Thay đổi |
|---|---|
| `web/app.js` | Tự tính đầu vào hiện hành; vô hiệu hóa đồng bộ khi sửa; nối một bundle với radar, biểu đồ, bảng, KPI, trace; diễn giải tồn và đánh đổi. |
| `web/controls.js` | Kiểm tra hợp lệ trước khi gửi; debounce 550 ms; một request đang chạy và một bản nháp mới nhất; chặn phản hồi cũ. |
| `web/simulation-view.js` | Lớp hiển thị mới: mã chuyến, quota, slot/MIT, trạng thái CTOT, hàng chờ đầy đủ và đồ thị sổ kỳ. Chỉ chiếu dữ liệu, không lập lịch hay tối ưu. |
| `web/index.html` | Bố cục bài toán → phân bổ → chuyến điều tiết → kết quả; thu gọn đầu vào và xác thực; công thức MathML. Giữ nguyên thẻ liên kết `/story`. |
| `web/styles.css` | Giao diện tối thống nhất, biểu đồ tối, tên đại lượng nổi bật và bố cục hai kích thước yêu cầu. |
| `web/academy.js` | Giữ công cụ đầu vào trong ngăn thu gọn; không chiếm radar; không coi ô số trống là 0; MathML ba pha. |
| `server.py` | Đăng ký asset `simulation-view.js` và tài liệu nghiệm thu/khoa học mới. Các khóa và nhánh `/story` được giữ nguyên. |
| `launch.py` | Bổ sung kiểm tra byte của `simulation-view.js` trước chỉ dẫn khóa; giữ đủ 5 asset story và mọi đích mở `/story`. |
| `interactive_audit.py` | Công cụ audit HTTP thật, đo lời gọi sản xuất ba pha/verifier; lưu đầu vào, response, hash và phép tính tay. |
| `tests/test_auto_run.py`, `tests/test_interactive_audit.py` | Sáu bài bổ sung cho debounce, race, miền hợp lệ, payload và bằng chứng API/tính tay. |
| `tests/browser_interactive.cjs` | Kiểm tra Microsoft Edge cài trên máy ở chế độ headless, dùng API sản xuất và lưu ảnh; chỉ trì hoãn vận chuyển để thử race, không dựng kết quả. |
| `README.md`, `../BAT_DAU_O_DAY.txt` | Hướng dẫn tự tính, đường vào lab và hồ sơ mới; giữ nguyên README bước 3 của story. |
| `docs/KIEM_CHUNG_KHOA_HOC_2026-10-19.md` | Ma trận phương trình (5)–(14), Hình 6, quy ước, điểm paper chưa rõ, đối chứng và phép tính độc lập. |
| `docs/NGHIEM_THU_TUONG_TAC_2026-10-19.md`, `docs/CHECKLIST_EDGE_TUONG_TAC_2026-10-19.md` | Kết quả, giới hạn bằng chứng và checklist nghiệm thu trực tiếp. |
| `evidence/interactive-2026-10-19/` | Log kiểm thử, HTTP, ảnh Edge, SHA nguồn/ảnh và bằng chứng giữ bản gốc/story. |

`model.py`, `solver.py`, `verifier.py`, `scenarios.py`, `teaching.py`, `problem.js` và `playback.js` không thay đổi. Các kết quả S01–S06 vẫn bằng đầy đủ baseline. Không khẳng định tái lập hoàn toàn Huang hoặc tối ưu toàn cục ngoài miền đã kiểm.

## Lớp story được bảo toàn

Các file `web/story.html`, `web/story/*`, `tests/test_story_page.py`, tài liệu story và phần tích hợp story do DeepSeek bổ sung đồng thời được giữ nguyên. Theo chỉ dẫn mới của người dùng, không sửa các route `/story`/`/story.html`, nhánh static story, 5 tên asset/đích mở của launcher, liên kết header, README bước 3 hoặc mục CHANGELOG `0.1.4-story`. Chứng cứ và nội dung bảo vệ ở `evidence/interactive-2026-10-19/story-preserved.json`.

## Gói và bản đối chứng

- Gói mới: `BAN_LUU/v0.1.3-GVHD-interactive-2026-10-19/`, gồm ZIP, SHA-256 và manifest khác biệt so với snapshot đầu đợt.
- Snapshot trước chỉnh: `BAN_LUU/v0.1.3-GVHD-before-interactive-2026-10-19/beijing_emit-original.zip`.
- ZIP v0.1.3-GVHD và v0.1.2-ui trong thư mục phiên bản cũ giữ nguyên SHA gốc.
- Bàn giao bằng ZIP. Git repository nằm trong `beijing_emit`; không tạo commit gộp các thay đổi story đang dùng chung workspace. Các tag `v0.1.2-ui` và `v0.1.3-GVHD` vẫn hiện diện, không di chuyển hoặc thay thế tag.

ZIP mới chứa ứng dụng và hồ sơ, gồm lớp story đã bảo toàn; không chứa Python/Node, cache hay ZIP lịch sử. Khi chuyển máy cần Python 3.10+; Node/Playwright chỉ cần để tái chạy các kiểm thử trình duyệt. Xem biên bản nghiệm thu cho lệnh và giới hạn môi trường.
