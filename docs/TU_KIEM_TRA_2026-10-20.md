# Báo cáo tự kiểm tra mô phỏng E-MIT ngày 20/10/2026

## Đánh giá

Mô phỏng đủ dùng để báo cáo quá trình xây dựng, tính tay S02, quan sát mô hình S03 và thí nghiệm S06 trên dữ liệu tổng hợp đã khai báo. Trong các phép kiểm tra mới, chưa phát hiện sai lệch ở lịch, quota, chi phí hay kết quả tối ưu đã công bố cho đầu vào hiện tại. Bốn file lõi và kết quả sáu fixture giữ nguyên.

Có **một lỗi diễn đạt mức P2 cần sửa trước khi trình diễn ca chạm giới hạn** và ba điểm nhỏ cần hoàn thiện. Vì vậy, trạng thái phù hợp là **dùng được có điều kiện cho báo cáo mô hình hiện tại**, chưa phải hoàn tất tái lập định lượng Huang. Lượt này chỉ kiểm tra và lập báo cáo; không sửa nguồn sản phẩm.

## Phạm vi và bằng chứng mới

Kiểm tra nguồn, thuật toán, dữ liệu, HTTP API, các tab/chế độ, phát hoạt ảnh, bộ điều chỉnh đầu vào, đồ thị, sandbox, bộ nghiên cứu Huang, xuất hồ sơ, launcher và năm vị trí `/story` đã khóa. Sử dụng server kiểm tra mới tại cổng 8892 để tách khỏi trang người dùng đang mở tại 8891.

| Nội dung | Kết quả mới | Bằng chứng |
|---|---|---|
| Kiểm thử tự động | 116/116 đạt, 19,729 giây | `evidence/self-review-2026-10-20/unittest.txt` |
| HTTP API tính thật | 13 đầu vào chạy thành công; kiểm tra cả 422/429 | `http/summary.json` |
| Edge cho bản lab S01–S06 | 23/23 thao tác đạt, 20 lần `/api/run` thật | `lab-browser/browser-report.json` |
| Edge cho bộ Huang | 15/15 thao tác đạt | `huang-browser/browser-report.json` |
| Chạy CLI toàn bộ Huang | 16 ca xử lý xong; kết quả khớp lần bàn giao | `cli-all/summary.json` |
| Đối chiếu khoa học bổ sung | 16 ca đúng cấu hình và SHA; DP khác xác nhận optimum S06 | `science.json` |
| Bảo toàn nguồn | 48 file nguồn không đổi trong lượt kiểm tra; bốn file lõi khớp SHA | `audit-summary.json`, `system.json` |
| Vùng `/story` đã khóa | Cả năm vùng giữ nguyên | `system.json` |

Các đường dẫn bằng chứng ở trên nằm dưới `beijing_emit/evidence/self-review-2026-10-20/`, trừ đường dẫn được ghi đầy đủ. [Tổng hợp máy đọc được](../evidence/self-review-2026-10-20/audit-summary.json).

Edge cài trên máy là phiên bản 155, chạy headless. Đã kiểm tra 1920×1080 và 1366×768 cho bản lab; bộ Huang có thêm chiều rộng 800px. Không ghi nhận lỗi trang JavaScript, lỗi console hoặc yêu cầu tài nguyên trang ra ngoài loopback trong các luồng đã thử. Đây không phải nghiệm thu trình chiếu trực tiếp bằng người dùng.

## Các vấn đề phát hiện

### P2 Giải thích sai khi pha 3 chưa tìm xong

**Vị trí:** `web/academy.js:162`.

Ca suy giảm bốn kỳ dừng vì vượt 250.000 trạng thái, với trạng thái thật là `resource_limit`. Khi mở ca này trong mô phỏng, thanh trạng thái ghi đúng “Chạm giới hạn tìm kiếm”. Tuy nhiên, tại Học ba pha → pha 3, giao diện lại ghi:

> Không có đường E-MIT từ tập ứng viên này.

Đồng thời, chú thích vẫn nhắc “đường solver đã chọn” và đường màu xanh dù chưa có kết quả pha 3. Không có trace pha 3 không chứng minh rằng không tồn tại đường khả thi. Đây là lỗi trình bày có thể dẫn tới kết luận khoa học sai khi báo cáo; chưa thấy nó thay đổi kết quả số của backend.

**Cách tái hiện:** chạy nhóm Đổi thời gian → chọn bốn kỳ → Mở mô phỏng ca này → Học ba pha → pha 3.

**Hướng sửa:** phân biệt `resource_limit`, `infeasible_candidates` và `ok`; khi chạm giới hạn phải ghi chưa hoàn tất tìm kiếm, ẩn chú thích đường đã chọn và thêm kiểm tra hồi quy cho ca này. Không cần đổi thuật toán.

[Hồ sơ tái hiện](../evidence/self-review-2026-10-20/lab-browser/duration4-ui-finding.json) · [Ảnh giao diện thật](../evidence/self-review-2026-10-20/lab-browser/duration4-phase3-misleading-message.png).

### P3 Nhánh story chưa chặn nghiêm ngặt đường dẫn cha

**Vị trí:** `server.py:58`, thuộc vùng người dùng đã khóa.

Nhánh kiểm tra đường dẫn nằm trong `WEB`, chưa giới hạn riêng trong `WEB/story`. HTTP thô trên server kiểm tra cho kết quả:

| Yêu cầu | HTTP |
|---|---:|
| `/story/../app.js` | 200 |
| `/story/../index.html` | 200 |
| `/story/../../model.py` | 404 |

Các file đọc được trong phép thử đều là tài nguyên web vốn công khai. Chưa thấy khả năng đọc file riêng tư ngoài `web`; mức ảnh hưởng hiện tại thấp. Tuy vậy, yêu cầu “chặn ../” chưa được đáp ứng nghiêm ngặt. Không chỉnh vùng này trong lượt kiểm tra; việc sửa cần được báo trước theo chỉ dẫn đã khóa của người dùng.

### P3 Nhãn nguồn của ca Huang dẫn xuất chưa chính xác

**Vị trí:** `web/app.js:86`.

Khi mở lại ca nghiên cứu như `huang-capacity-25` hoặc `huang-duration-4`, nhãn ngắn hiện “Dữ liệu người dùng”. Bản ghi chuyến thực tế vẫn giữ nguyên dữ liệu tổng hợp của S06. Chi tiết nguồn và SHA đúng; đây là nhãn gây nhầm nhẹ. Nên hiện nguồn dẫn xuất từ S06, đồng thời giữ khả năng nhận biết dữ liệu đã chỉnh tiếp.

### P3 Hàm benchmark trực tiếp chưa kiểm tra đầy đủ miền đầu vào

**Vị trí:** `huang_benchmark.py:60`.

Gọi trực tiếp `audit()` với bản sao S02 có `profile='unsupported-profile'` và không có lịch E-MIT vẫn trả `pass/complete`, trong khi validator của mô hình từ chối profile đó. Hàm hiện chỉ kiểm tra một phần cấu trúc.

API benchmark đang chạy fixture S06 hợp lệ cố định, nên vấn đề này không làm sai chứng nhận S06 hiện tại. Cần gia cố trước khi mở benchmark cho dữ liệu tùy nhập: kiểm tra đầy đủ miền hỗ trợ hoặc áp dụng tiền điều kiện đầu vào đã được xác thực một cách rõ ràng. [Bằng chứng](../evidence/self-review-2026-10-20/science.json).

### Bảo trì bộ kiểm thử trình duyệt cũ

`tests/browser_interactive.cjs:110` và một số dòng tiếp theo còn thao tác với `.input-drawer`, thành phần đã bỏ khỏi giao diện. Đây là thiếu cập nhật của harness, không phải lỗi thao tác của ứng dụng. Lượt kiểm tra này dùng bản harness thích ứng chỉ đọc, đặt tại `tmp/self-review-2026-10-20/`, và đã kiểm tra 23 luồng trên giao diện hiện tại. Cần cập nhật harness chính trước khi dùng nó cho lần nghiệm thu tự động tiếp theo.

## Tình trạng khoa học của S06

Cả 16 cấu hình đúng với nhóm thí nghiệm đã chọn từ paper: ca 24/28, khảo sát năng lực với kỳ đầu 30 và kỳ sau 25…35, khảo sát thời gian 2…5 kỳ với năng lực 31. Mỗi ca giữ nguyên đủ 184 bản ghi chuyến. SHA đầu vào tính lại đúng; mọi lịch đã trả về phục vụ đủ 184 chuyến và tồn cuối bằng 0.

| Ca | Có lịch E-MIT | Chứng nhận tập ứng viên |
|---|---|---|
| Chính + 11 ca năng lực | Có, 12 ca | Đạt |
| Suy giảm 2 kỳ | Có | Đạt |
| Suy giảm 3 kỳ | Có | Chưa đủ: oracle mặc định vượt 50.000 đường |
| Suy giảm 4 kỳ | Chưa có kết quả hoàn tất | Solver pha 3 chạm giới hạn 250.000 trạng thái |
| Suy giảm 5 kỳ | Chưa có kết quả hoàn tất | Pha 2 vượt giới hạn 20.000 tổ hợp thô |

Tổng cộng **14 ca có lịch, 13 ca được chứng nhận đầy đủ trong tập ứng viên và hai ca chạm giới hạn**. Rate-based và Need-based* có lịch ở cả 16 ca. `unknown` và `resource_limit` không đồng nghĩa bài toán không có nghiệm.

Ca S06 chính giữ nguyên Cost = 930.942,264648; TD = 7.339,25 phút; AF = 164; AD = 44,751524 phút/chuyến chậm; L = 282; J = 931.224,264648. Các phương pháp không có thứ hạng cố định trên mọi chỉ số: E-MIT có chi phí thấp hơn hai đối chứng ở ca này, nhưng L cao hơn; AD của Rate-based thấp hơn một chút.

### Optimum toàn miền được xác nhận lại

Benchmark vét cạn mới xét đủ 406.800 ma trận của ca chính. Lượt kiểm tra này bổ sung một bộ tối ưu DP hai chiều theo tổng quota, khác cách vét cạn và khác ba pha E-MIT. Nó xác nhận cùng kết quả:

- Quota optimum: `[[15,2],[1,9],[6,13],[2,4]]`.
- J optimum ≈ **930.971,879071**.
- Gap E-MIT = **262481/1040 ≈ 252,385577**, bằng khoảng **0,02711%** J optimum.

Bộ tối ưu bổ sung dùng hàm dựng lịch của model sản xuất; nó độc lập về phép tìm optimum, không phải một hiện thực lịch độc lập thứ ba. Benchmark ban đầu dùng lịch riêng của verifier. Hai cách tìm optimum nhất quán là chứng cứ bổ sung tốt, vẫn không giải quyết dữ liệu gốc còn thiếu hoặc những điểm paper chưa rõ.

`pass` ở benchmark nghĩa phép đối chiếu hoàn tất và nhất quán; nó không có nghĩa E-MIT đạt optimum toàn cục. Kết quả hiện tại xác nhận E-MIT tốt nhất trong tập ứng viên đã cố định, còn gap khác 0 trên toàn miền quota.

## Mức sẵn sàng để báo cáo

| Nội dung trình bày | Đánh giá |
|---|---|
| S02 tính tay và đối chiếu từng chuyến | Sẵn sàng |
| S03 giải thích ba pha và đánh đổi | Sẵn sàng trong miền mô hình đã chốt |
| S06 chính và 11 ca thay đổi năng lực | Sẵn sàng, khai báo dữ liệu tổng hợp |
| Ca thời gian 2 kỳ | Sẵn sàng |
| Ca thời gian 3 kỳ | Có thể trình bày kết quả kèm trạng thái chưa đủ chứng nhận |
| Ca thời gian 4–5 kỳ | Chỉ trình bày giới hạn tìm kiếm; chưa dùng như kết quả E-MIT đã giải xong |
| Khớp định lượng Bảng 5 Huang | Chưa xác nhận được do thiếu dữ liệu từng chuyến và quy ước tác giả |
| ILP nguyên bản và DP trường hợp đặc biệt | Chưa triển khai tái lập; benchmark toàn miền hiện tại là phép đối chiếu riêng |

Ưu tiên tiếp theo là sửa lời giải thích pha 3 và bổ sung kiểm thử đúng trường hợp bị bỏ sót. Sau đó chỉnh nhãn nguồn, cập nhật harness trình duyệt chính và gia cố đầu vào benchmark. Phần `/story` cần được báo trước khi sửa. Việc hoàn thiện các ca dài hơn hoặc đối chiếu nguyên bản phải được tách khỏi yêu cầu bảo toàn lõi và công bố rõ cấu hình, miền chứng nhận.

Nguồn nghiên cứu: Huang và cộng sự (2019), [Generalized Method of Modeling Minute-in-Trail Strategy for Air Traffic Flow Management](https://doi.org/10.1155/2019/6059608), đối chiếu bản PDF local và các mục 6.1–6.5.
