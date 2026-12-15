# Biên bản bàn giao v0.1.3-GVHD — 19/10/2026

**Kết luận: ĐẠT KIỂM THỬ TỰ ĐỘNG, CHỜ NGHIỆM THU THỦ CÔNG EDGE.** Chưa đánh dấu nghiệm thu toàn bộ đặc tả. Tag/ZIP nhận diện bản giao để kiểm tra, không chứng nhận các mục thị giác chưa làm.

## Phạm vi thực hiện

| Ưu tiên | Thành phần | Trạng thái |
|---|---|---|
| P0 | Hai chế độ và radar CTOT theo số hành lang thật | Đã triển khai; nguồn JS kiểm bằng DOM shim, hình ảnh/click Edge chưa xác minh |
| P0 | Thẻ Cn/Dt/Ct/Gap, sổ kỳ, đồ thị/chọn kỳ/timeline | Đã triển khai;53trạng thái khớp backend, bố cục/hover còn chờ |
| P0 | Tập con chuyến/từng hành lang-kỳ, ID giữ/loại, năng lực và preset reset | Đã kiểm đầu vào/SHA/invalidation/tính lại; thao tác kéo/bấm thật chờ Edge |
| P0 | DP pooled/chi phí từng chuyến, V/backtrack, baffles, đồ thị ứng viên | Backend/nguồn JS được kiểm; S02/S03 dùng trace thật |
| P0 | Verifier, trade-off, S05 tập rỗng, ma trận khoa học | Hồi quy số đạt; xem/bấm thực chờ Edge |
| P1 | Sandbox quota+backend+verifier+SHA riêng | Đã kiểm quota hợp lệ/sai tổng/miền/SHA và stale result; UI thật chờ |
| P1 | Hậu kiểm L trên quota cố định và oracle nhỏ | Đã kiểm; không tái tối ưu |
| P1 | Generator vượt fixture, sensitivity nhiều điểm | Chưa triển khai, không có số/điều khiển giả |
| P2 | Theme switch, quiz, HTML báo cáo độc lập | Chưa triển khai |

## Kết quả tự động

- **55/55tests đạt**:40tests cũ và15tests mới;0failures,0errors,0skipped.
- Toàn mảng results của6fixture bằng v0.1.2-ui, gồm quota/lịch/chỉ tiêu/trace/trạng thái.
- SHA256 model.py/solver.py/verifier.py/scenarios.py không đổi. Baseline tag/ZIP được đối chiếu trước đóng gói.
- HTTP thật: asset local, /api/run, /api/value-probe, /api/evaluate-quota, ma trận, kiểm schema/SHA/Origin.
- Probe S03: COR1(6)=73223/15; COR2(1)=21350/3. Sandbox S02(3,0):Cost10192/15,L10,J10342/15,verifier pass.
- display-proof.json:53trạng thái phương pháp–kỳ, demand/capacity/quota/scheduled/backlog-in/out và hành lang.
- frontend-source-check.json:13luồng JS+HTTP, gồm chọn chuyến/năng lực, xóa stale, tính lại cùng hash, đổi phương pháp/chuyến, baffles/xem đường, S05, hồi phục S06 và bỏ response khi input đổi lúc request chạy.
- syntax-check.json: module JS qua node --check. Runtime không phụ thuộc CDN/font/icon ngoài; offline Edge thật vẫn chờ kiểm tra.

DOM shim là bộ test mã có mô hình DOM giới hạn, không phải browser/headless hoặc ảnh render. Nó không xác minh CSS/layout, focus/hitbox, biểu tượng nhìn rõ, tốc độ máy, tải tệp hoặc console. Không dùng lại Computer Use hoặc cơ chế trình duyệt tự động khác sau khi công cụ bị dừng.

## Các kết quả bất lợi được giữ

| Ca | Cần công bố |
|---|---|
| S01 | Cost0 nhưng J E-MIT10>Rate/Need*8 |
| S02 | Ba phương pháp đồng hạng |
| S03 | Cost thấp hơn nhưng TD347>237,AD≈49,57>29,625; oracle J≈13042,87,gap≈669,33 |
| S05 | Không có ứng viên E-MIT, không kết luận bất khả thi toàn miền |
| S06 | L E282>118/120; AD E lớn hơn Rate; oracle vượt giới hạn; flight-level synthetic |

## Phần chưa xác minh

Người dùng thực hiện [CHECKLIST_EDGE_V013.md](CHECKLIST_EDGE_V013.md):1920×1080/1366×768, radar đứng/phát/chọn, nút/range/tooltip/legend, đổi tab/đồ thị, bàn phím, import/export, console và offline thật. Chưa có screenshot v0.1.3 được xác nhận; ảnh v0.1.2-ui chỉ là lịch sử.

Nếu có lỗi, ghi dòng checklist, scenario/mode/thời điểm/inputSHA và ảnh. Sau khi sửa/kiểm lại mới nâng lên nghiệm thu đầy đủ. Không đổi công thức hoặc kết quả để xử lý lỗi trình bày.

## Hồ sơ và rollback

Kế hoạch, nguồn/giới hạn, checklist, kịch bản GVHD và changelog trong docs. evidence/v0.1.3-GVHD chứa kiểm thử, changed-files.json và source-manifest.json. ZIP/SHA256/acceptanceJSON nằm cùng BAN_LUU/v0.1.3-GVHD trong workspace. SHA ZIP chỉ ở sidecar để tránh tự tham chiếu.

Baseline v0.1.2-ui giữ tại BAN_LUU/v0.1.2-ui và tag0386eb1; rollback bằng bản giải nén riêng. Chưa triển khai TSN TMC hoặc online.
