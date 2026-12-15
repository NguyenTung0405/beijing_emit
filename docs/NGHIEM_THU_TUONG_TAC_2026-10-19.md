# Nghiệm thu mô phỏng tương tác E-MIT — 19/10/2026

**Kết luận: đạt hồi quy khoa học, API thật và 19 phép thử trên Microsoft Edge headless; đã có ảnh ở hai viewport yêu cầu.** Kiểm tra bằng chuột/bàn phím trên cửa sổ Edge hiển thị và đánh giá trực tiếp khi trình chiếu vẫn có checklist riêng.

## Phạm vi và căn cứ

Bản cải tiến tiếp tục là website v0.1.3-GVHD và backend Python ba pha. Không thay đổi `model.py`, `solver.py`, `verifier.py`, `scenarios.py`; không điều chỉnh nghiệm để E-MIT thắng đối chứng. Báo cáo học thuật riêng: [KIEM_CHUNG_KHOA_HOC_2026-10-19.md](KIEM_CHUNG_KHOA_HOC_2026-10-19.md).

Nghiệm thu được tách thành: hồi quy khoa học; API HTTP thật; kiểm tra trạng thái JavaScript; trình duyệt và ảnh giao diện. DOM shim không xác minh bố cục, kích thước máy bay hay vùng bấm thực.

## Luồng tính toán đã kiểm tra

`Đầu vào hiện hành → POST /api/run → validate → pha 1 DP → pha 2 0–1 → pha 3 đường ứng viên → quota → RBS/CTOT → delay/Cost/L/J → verifier → teaching → một bundle kết quả`.

Handler không có bộ nhớ đệm kết quả. Trong kiểm thử HTTP, các wrapper đếm lời gọi đều chuyển tiếp vào đúng hàm sản xuất, không thay thuật toán hoặc trả dữ liệu dựng sẵn. Mỗi trong **13 request hợp lệ** gọi `run`, `phase1`, `phase2`, `phase3`, `verify_bundle` đúng một lần. S02 gửi lại cùng đầu vào vẫn gọi đủ các hàm, có thời điểm tính mới và kết quả giống nhau như mong đợi. Request thứ 14 là đầu vào sai: vào `run` rồi dừng ở validation. Bộ khóa đồng thời được kiểm riêng, trả 429 khi đang bận.

Mỗi response có `scenario` bằng chính JSON gửi lên, `run.input_sha256`, thời điểm tính và thời gian xử lý. Hồ sơ audit giữ cả đầu vào, toàn response, SHA response HTTP và SHA nội dung `results`. Các sửa đổi riêng số chuyến, năng lực, loại tàu bay, khách thường, khách quan trọng, ETOT đều có SHA mới và kết quả mới. SHA là dấu vết nội dung; không thay thế xác minh độc lập.

Trình duyệt xóa hiệu lực kết quả ngay khi sửa, kiểm hợp lệ trước gửi, debounce 550 ms, chỉ giữ bản nháp mới nhất. Request đang chạy được đợi kết thúc; response cũ bị bỏ theo revision rồi mới chạy dữ liệu mới. Cách này phù hợp bộ khóa một solver ở backend và tránh nhiều request chồng nhau. Nút **Tính lại** cho phép chạy lại chủ động cùng đầu vào.

## Bằng chứng HTTP mới

Lệnh tái chạy, dùng thư mục bằng chứng mới để tránh ghi đè:

```powershell
python -m beijing_emit.interactive_audit --output-dir evidence/interactive-RETEST/api
```

Audit đã chạy trên `http://127.0.0.1:8878`; server kiểm thử được đóng sau khi kết thúc. Tất cả fixture S01–S06 có toàn bộ `results` bằng baseline đã nghiệm thu v0.1.2-ui. Bằng chứng ở [summary.json](../evidence/interactive-2026-10-19/api/summary.json), [requests.json](../evidence/interactive-2026-10-19/api/requests.json), `input-*.json`, `response-*.json`.

| Ca E-MIT | Quota suy giảm theo hành lang | Cost | TD | L |
|---|---|---:|---:|---:|
| S02 gốc: 5 chuyến, Cₜ=3 | (2), (1) | 506,133333 | 146 | 8 |
| S02 chọn 4 chuyến; loại A03 | (1), (2) | 305,066667 | 88 | 10 |
| S02 5 chuyến, Cₜ=2 | (1), (1) | 662,133333 | 191 | 13 |
| S02 chỉ A02: L→H | (3), (0) | 1.933,15 | 196 | 10 |
| S02 chỉ A02: 20 khách thường | (2), (1) | 989,466667 | 146 | 8 |
| S02 chỉ A02: 20 khách quan trọng | (3), (0) | 1.312,80 | 196 | 10 |
| S02 chỉ A02: ETOT 1→31 phút | (2), (1) | 402,133333 | 116 | 8 |
| S03 | (3,3), (0,1) | 13.706,20 | 347 | 6 |

Các chỉnh sửa được thử **riêng từ S02 gốc**, tránh nhầm hiệu ứng gộp. Trường hợp 4 chuyến dùng ID A01/A02/B01/B02, đúng chính sách chọn luân phiên hành lang của giao diện. Trường `derivation` mô tả thao tác chọn trên UI có thể làm SHA UI khác đầu vào API tối giản ở bảng, dù tập chuyến và nghiệm giống nhau.

Không phải mọi sửa thuộc tính đều buộc đổi quota. Ví dụ tăng khách thường A02 lên 20 làm Cost đổi nhưng quota/TD giữ nguyên; đó là phản ứng hợp lệ của mô hình.

Đầu vào `{}` trả 422 với lỗi và không có `results`. Bộ khóa bận trả 429, không trả lịch cũ. E-MIT S05 trả `infeasible_candidates`, không có `metrics` hoặc lịch giả; các đối chứng vẫn có lịch và oracle toàn miền tìm được giá trị khả thi.

## Tính độc lập bằng tay — S02

Với quota COR1=2, slot suy giảm ở phút 0/30; COR2=1 ở phút 0. Phục hồi bắt đầu phút 60. CTOT A01/A02/A03/B01/B02 lần lượt 0/30/60/0/60. Delay là 0/29/58/0/59, tổng **146 phút**, 3 chuyến chậm.

Mọi tàu bay L, không có chi phí hành khách: Cost = 146×208/60 = **7592/15 ≈ 506,133333**. Load có bước trở lại năng lực bình thường: (4−2)²+(3−1)²=**8**. Với α=β=1, J=**7712/15 ≈ 514,133333**. Tồn cuối kỳ suy giảm 2, tồn cuối kỳ phục hồi 0. Ba phương pháp đồng hạng S02. [manual-S02.json](../evidence/interactive-2026-10-19/api/manual-S02.json) ghi đối chiếu kết quả HTTP.

## Những kết quả bất lợi được giữ

- S01: Cost=TD=0 nhưng J E-MIT=10, Rate/Need*=8.
- S03: E-MIT giảm Cost nhưng TD=347 lớn hơn TD đối chứng=237. Cost surrogate pha 1 không phải Cost lịch cuối.
- S05: thiếu ứng viên trong miền ba pha không đồng nghĩa bài toán quota toàn cục bất khả thi.
- S06: 184 chuyến, 4 hành lang, 6 kỳ dữ liệu; số đếm tham chiếu Bảng 4, dữ liệu từng chuyến tổng hợp. Không tuyên bố tái lập Bảng 5 hoặc tối ưu toàn cục khi oracle vượt miền kiểm chứng.

## Hồi quy và bảo toàn

Trước tích hợp, toàn bộ **55/55 bài kiểm thử hiện có đạt**, không skip. Sau tích hợp, **83/83 bài đạt**, 0 lỗi, 0 thất bại, 0 skip, trong 15,196 giây: 55 bài gốc + 3 bài tự tính + 3 bài công cụ audit + 22 bài trang `/story` từ thay đổi đồng thời bên ngoài. Kết quả được ghi trong [unittest-final.txt](../evidence/interactive-2026-10-19/unittest-final.txt) và [acceptance.json](../evidence/interactive-2026-10-19/acceptance.json). Không nhận 22 bài `/story` là tác giả của lần cải tiến mô phỏng này.

Lần thử đầu dùng Python 3.12 trong `.venv` gặp lỗi khởi tạo DLL khi tạo tiến trình Node: 6 bài JS không chạy được. Chuyển sang `python` cài sẵn 3.14.7 chạy đủ 55 bài thành công, không sửa bài kiểm để bỏ qua lỗi. Đây là giới hạn môi trường kiểm thử, không phải thay đổi thuật toán hoặc lỗi solver HTTP.

Shortcut `CONG_CU/mo_web.py` với đúng Python bundled mà `MO_WEB.cmd` lựa chọn đã được chạy thật trên cổng 8890: trang gốc, module giao diện, health đều 200; S02 HTTP tính đúng TD146/Cost506,133333. Server thử đã dừng. [launcher.json](../evidence/interactive-2026-10-19/launcher.json) ghi phạm vi này; thao tác tự mở cửa sổ trình duyệt chưa thuộc phép thử launcher. Thay đổi đồng thời từ một tiến trình làm việc khác thêm `/story` và đổi trang mở mặc định; phần đó được bảo toàn, không nhận là sản phẩm của lần cải tiến mô phỏng này. Giao diện được nghiệm thu ở `/` hoặc `/lab`.

[protection.json](../evidence/interactive-2026-10-19/protection.json) kiểm tra:

- ZIP v0.1.2-ui: SHA256 `11422ad5fcab8b2258ae95ca8ccc0e30000a349f5b3987c5bf82307aa5b38448`, bằng sidecar gốc.
- ZIP v0.1.3-GVHD: SHA256 `fe6e80fe55a9bba8e4ffe3cde1cd87a6eb5fc03e35b23d5d301555e7411e0804`, bằng sidecar gốc.
- Snapshot v0.1.3 trước cải tiến giữ đủ 63 mục khớp source-manifest cũ; không ghi đè bằng chứng lịch sử.
- Bốn file khoa học lõi khớp toàn bộ SHA baseline.

## Trình duyệt, ảnh và phạm vi chưa xác minh

Microsoft Edge cài trên máy, phiên bản **155.0.4283.45**, đã chạy headless bằng script [browser_interactive.cjs](../tests/browser_interactive.cjs) từ 21:56:51 đến 21:57:05 ngày 19/10/2026 (giờ Việt Nam). [browser-report.json](../evidence/interactive-2026-10-19/browser/browser-report.json) ghi **19/19 phép thử đạt**, **19 POST `/api/run` HTTP 200 thật**, 0 lỗi trang, 0 lỗi console. Mức đồng thời tối đa bằng 1 cho cả request solver và transport HTTP tính đến sự kiện kết thúc truyền.

Các thao tác thực đã kiểm: tự tính S02; nhìn thấy đủ 5 mã chuyến với màu chữ đọc được; chọn 5→4 chuyến; đổi năng lực; sửa lần lượt từng trường loại tàu bay/khách thường/khách quan trọng/ETOT theo đầu vào UI hiện hành; JSON sai không gửi POST; sửa nhanh chỉ gửi bản nháp cuối; chặn response cũ khi trì hoãn một request thật; ô số trống; Tính lại không đổi đầu vào vẫn có POST và thời điểm tính mới; S03 DP pooled/đánh đổi Cost–TD; S01 J kém; S05 tập ứng viên rỗng; S06 nhiều hành lang và đồng bộ kỳ hồi phục; phát/tua/chọn chuyến/đổi phương pháp; sandbox không ghi đè nghiệm E-MIT. Từng input/response trình duyệt nằm cạnh report dưới tên `api-*-input.json`, `api-*-response.json`.

Không có cuộn ngang **toàn trang** tại viewport 1920×1080 và 1366×768 khi kiểm tab mô phỏng, đầu vào, đối chứng, kiểm chứng và đối chiếu paper. Cuộn ngang cục bộ của bảng/biểu đồ lớn vẫn được phép. Bộ bằng chứng có 11 ảnh, gồm:

- [S02 1920×1080 toàn trang](../evidence/interactive-2026-10-19/browser/edge-1920x1080-final-full.png).
- [S02 1366×768 toàn trang](../evidence/interactive-2026-10-19/browser/edge-1366x768-final-full.png).
- [S03 đánh đổi](../evidence/interactive-2026-10-19/browser/edge-s03-tradeoff-full.png), [S05 không có ứng viên](../evidence/interactive-2026-10-19/browser/edge-s05-no-candidates-full.png), [S06 hồi phục](../evidence/interactive-2026-10-19/browser/edge-s06-recovery-full.png).

Trang chạy với mọi request tài nguyên bị giới hạn vào loopback: 31 request trang đều tới 127.0.0.1, không có lần thử gọi tài nguyên ngoài. Bằng chứng này xác nhận trang không cần CDN/tài nguyên Internet; không đồng nghĩa đã ngắt card mạng hoặc đo lưu lượng nền của Windows/Edge.

Headless dùng bộ máy render Edge thật và có ảnh giao diện; nó không thay thế nghiệm thu của người dùng trên cửa sổ hiển thị, bàn phím vật lý, chuột, máy chiếu và zoom hệ thống. Các mục xuất/tải tệp thực, focus bằng bàn phím và ngắt Internet vật lý vẫn cần kiểm trực tiếp theo [CHECKLIST_EDGE_TUONG_TAC_2026-10-19.md](CHECKLIST_EDGE_TUONG_TAC_2026-10-19.md).

Không triển khai TSN TMC, không thay mô hình khoa học, không dùng kết quả solver lưu sẵn để phát lại.
