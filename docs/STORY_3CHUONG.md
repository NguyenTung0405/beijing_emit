# Trang báo cáo ba chương (`/story`)

Lớp trình bày dành cho buổi báo cáo trước hội đồng. Mục tiêu: người xem hiểu bài toán,
cách làm và cái giá phải trả mà không cần đọc ký hiệu toán.

## Mở

```powershell
python -m beijing_emit.server --port 8766
```

- Báo cáo: `http://127.0.0.1:8766/story`
- Bản kỹ thuật cũ (6 tab): `http://127.0.0.1:8766/`
- Nhảy thẳng một chương: `/story?s=recovery&ch=3` (`s` = id kịch bản, `ch` = 1–4)
- Phím `1`–`4` để nhảy chương khi đang trình bày.

`MO_WEB.cmd` mở thẳng `/story`; bản lab vẫn nguyên ở `/`.

## Ba chương

| Chương | Trả lời câu hỏi | Nguồn số |
|---|---|---|
| 1 · Vấn đề | Kỳ này có bao nhiêu chuyến, còn bao nhiêu slot, thiếu bao nhiêu? | `web/problem.js` đếm ETOT trong kỳ, **không cần solver** |
| 2 · Quy trình | Ba pha làm gì, ra con số nào? | `results[0].trace[0..2]` + `verification.methods[0]` |
| 3 · Kết quả & đánh đổi | Chỉ số nào tốt lên, chỉ số nào xấu đi, vì sao? | `teaching.comparison` + `verification.global` |
| 4 · Bằng chứng | Số này ở đâu ra? | `flights`, `periods`, `run.input_sha256` |

Không có phép tính nào chạy trong trình duyệt. Mọi con số đọc từ một response `/api/run`.

## Cùng một hồ sơ, không hard-code

`web/story/copy.js` sinh toàn bộ câu chữ. Ba quy tắc được test chặn:

1. Không có số của fixture nào nằm trong mã nguồn (`test_no_fixture_numbers_hardcoded`).
2. Câu kết luận phải khớp hồ sơ: S02 là **đồng hạng**, S03 là **chi phí giảm nhưng tổng chậm tăng**, S05 là **không có lịch** (`StoryCopyTests`).
3. Mọi `$('id')` trong `main.js` phải tồn tại trong `story.html` (`test_every_id_lookup_exists`).

## Vì sao ba pha đặt tên như vậy

Quy hoạch động ở pha 1 chia **năng lực cho từng hành lang**, không chọn giờ cất cánh.
CTOT chỉ sinh ở bước cuối, sau khi quota từng kỳ đã chốt, theo khe thời gian cố định (RBS).
Trang ghi đúng thứ tự này; phần “Vì sao không phải tối ưu CTOT bằng DP?” ở chương 2 giải thích
khi bị hỏi.

## Trạng thái xấu phải hiện

- S05 (tập ứng viên rỗng): chương 3 báo “E-MIT không có lịch trong miền ba pha”, không tô hồng.
- S01: E-MIT có `J` cao hơn baseline, bảng ghi “xấu hơn” bình thường.
- S03: kèm hộp “Giới hạn phương pháp” nêu khoảng cách tới phương án tốt nhất trong toàn miền quota.

## Kiểm thử

```powershell
python -m unittest beijing_emit.tests.test_story_page -v
python -m unittest discover -s beijing_emit/tests -t .
```

`tests/story_harness.mjs` chạy `main.js` với DOM shim và HTTP thật: kiểm tra nội dung render,
chuyển kịch bản, trạng thái rỗng. **Không** phải kiểm tra thị giác — không có CSS/layout engine.

## Ảnh chụp

`evidence/story-v1/` (Edge headless, 19/10/2026):

| Tệp | Nội dung |
|---|---|
| `ch1-1920.png` | Chương 1 ở 1920×1080 — vừa trọn một màn hình |
| `ch1-1366.png` | Chương 1 ở 1366×768 — ba con số dồn thành một hàng, vẫn vừa màn hình |
| `ch2-1920.png` | Chương 2 — ba pha, thanh phân bổ, lưới quota, dải kiểm chứng |
| `ch3-1920.png` | Chương 3 — −34,5% / +46,4%, bảng delta, tán xạ, cơ chế đánh đổi |
| `story-tall.png` | Toàn trang (1920×3200) để soát nhịp cuộn |

Kịch bản mặc định khi mở `/story` là **S03** (`recovery`) vì đây là ca duy nhất có
đánh đổi thật; S02 (đồng hạng) và S05 (không có nghiệm) dùng để trả lời chất vấn.

## Còn chờ

Kiểm tra cảm giác trình chiếu trên máy thật (font máy chiếu, độ sáng phòng, tốc độ cuộn)
và bổ sung ảnh chụp màn hình chương 4 nếu cần dán vào phụ lục báo cáo.

## Hoàn nguyên

Xoá `web/story.html`, thư mục `web/story/`, `tests/test_story_page.py`, `tests/story_harness.mjs`;
bỏ các khoá `/story` trong `server.py` và `ASSETS` trong `launch.py`; gỡ liên kết “Ba chương” ở
`web/index.html`. Lõi khoa học không bị ảnh hưởng trong mọi bước.
