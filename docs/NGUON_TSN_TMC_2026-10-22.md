# Nguồn công khai cho nghiên cứu E-MIT tại TSN–TMC

Ngày rà soát: **22/10/2026**, múi giờ Asia/Saigon. Đây là hồ sơ khảo sát nguồn, chưa phải đặc tả mô hình, dữ liệu khai thác hay một kịch bản TSN đã được chạy. S06 và lõi E-MIT tiếp tục giữ nguyên.

## Kết quả chính

- Có nguồn chính thức về phân khu và thủ tục bay, đủ để bắt đầu xác định phạm vi nghiên cứu TSN–TMC.
- Phải đọc eAIP cùng các AIP SUP còn được liệt kê; các trang gốc có thể vẫn chứa nội dung đã được bổ sung thay thế.
- Trong phạm vi nguồn đã kiểm tra, chưa xác lập được bộ năng lực TSN–TMC/hành lang và dữ liệu từng chuyến đáp ứng trực tiếp đầu vào E-MIT. Không kết luận rằng những dữ liệu ấy không tồn tại ở nơi khác.
- Hướng khả thi trước mắt là nghiên cứu theo cấu trúc công bố, với phần nhu cầu/năng lực chưa có nguồn được khai báo là giả định. Chưa gán giá trị giả định hoặc tạo kịch bản sản phẩm trong lượt này.

## 1. Phiên bản tài liệu và chuỗi bổ sung

[Trang lịch sử eAIP chính thức](https://aim.vatm.vn/images/stories/vnaic.vn/SanPhamDichVu/AIPVietNam/AIP/history-en-GB.html) ghi bản đang có hiệu lực là **01 OCT 2026**, xuất bản **03 SEP 2026**; bản kế tiếp **29 OCT 2026** chưa có hiệu lực vào ngày rà soát. Đây là mốc tài liệu nghiên cứu, không thay thế việc kiểm tra NOTAM khi đánh giá khai thác.

[GEN 0.3 của gói 01 OCT 2026](https://aim.vatm.vn/images/stories/vnaic.vn/SanPhamDichVu/AIPVietNam/AIP/2026-10-01-AIRAC/html/eAIP/VV-GEN-0.3-en-GB.html) còn liệt kê 26/2025, 27/2025 và 11/2026, với thời hạn đến PERM. Đã tải trực tiếp bằng HTTPS và lưu nguyên byte. Công cụ đọc web trả lỗi cho riêng trang này nhưng không phải HTTP404: truy xuất trực tiếp trả HTTP200.

| Tài liệu | Ngày hiệu lực | Vai trò và cách sử dụng |
|---|---|---|
| [eAIP 01 OCT 2026](https://aim.vatm.vn/images/stories/vnaic.vn/SanPhamDichVu/AIPVietNam/AIP/2026-10-01-AIRAC/html/VV-cover-en-GB.html) | 01/10/2026 | Chọn gói nguồn theo ngày nghiên cứu |
| [ENR 2.1 trong gói này](https://aim.vatm.vn/images/stories/vnaic.vn/SanPhamDichVu/AIPVietNam/AIP/2026-10-01-AIRAC/html/eAIP/VV-ENR-2.1-en-GB.html) | Theo gói | Trang nền vẫn chứa cấu hình hai phân khu; không đọc riêng rồi coi là toàn bộ cấu trúc hiện hành |
| [AIRAC SUP 26/25](https://aim.vatm.vn/images/stories/vnaic.vn/SanPhamDichVu/AIPVietNam/AIP/2025-11-27-AIRAC/html/eSUP/VV-eSUP-25-26-vi-VN.html) | 27/11/2025 | Điều chỉnh phân chia TMA, thay các trang ENR liên quan |
| [AIRAC SUP 27/25](https://aim.vatm.vn/images/stories/vnaic.vn/SanPhamDichVu/AIPVietNam/AIP/2025-11-27-AIRAC/html/eSUP/VV-eSUP-25-27-en-GB.html) | 27/11/2025 | Thay thế các thủ tục và bảng tọa độ Point Merge cũ, thiết lập các thủ tục mới |
| [SUP 11/26](https://aim.vatm.vn/images/stories/vnaic.vn/SanPhamDichVu/AIPVietNam/AIP/2026-02-12/html/eSUP/VV-eSUP-26-11-en-GB.html) | 12/02/2026 | Sửa một số trang của SUP27/25; các nội dung khác của SUP27/25 giữ nguyên |

SUP26/25 mô tả ba phân khu **TSN ARR, LT ARR, TSN TMC**. TMC là vùng được xác định cùng các phần loại trừ; cấu hình có quan hệ với hướng đường CHC. Không biểu diễn nó thành một đĩa tròn đơn giản. Công bố này không tự chứng minh thời điểm hay chế độ khai thác thực tế tại Long Thành.

SUP27/25 §2.2 hủy các trang STAR nền AD2-VVTS-11-1…25 và bảng tọa độ RNAV1 Point Merge AD2-VVTS-1-70…74. Vì vậy không lấy bộ lộ điểm ở các trang nền ấy làm dữ liệu hiện hành. Cần dùng bản thay thế và các sửa đổi tiếp theo. Đã kiểm tra bảng, hình và mô tả thủ tục liên quan, không chỉ dựa vào tên file.

**Lưu ý tên file:** `vv-esup-26-25-approvedbycaav.pdf` mang số **26/25** theo tiêu đề trong PDF, không phải25/26. Ngày sửa file trên máy chủ cũng không thay cho ngày xuất bản/ngày hiệu lực ghi trong tài liệu.

## 2. Đã có các thủ tục tham chiếu, chưa chốt hành lang E-MIT

Ví dụ trong SUP27/25:

| Cấu hình | Nhóm thủ tục RNP tham chiếu | Điểm kết thúc của thủ tục | Trang SUP |
|---|---|---|---|
| RWY07 | ANBOV5E, TRN5K, SAPEN5G | SAMDU | 70–72 |
| RWY25 | ANBOV5A, TRN5B, SAPEN5B | SULUK | 77–80 |
| RWY25, phương án khác | ANBOV5B, TRN5C, SAPEN5N | BOMSU | 84–87 |

Đây là các ví dụ để định hướng đọc nguồn, không phải danh sách đầy đủ hay lựa chọn luồng đã duyệt. Thủ tục có điều kiện RNP/GNSS và hiệp đồng; một số phương án phụ thuộc hoạt động quân sự. Điểm bắt đầu/kết thúc STAR không tự là điểm chuyển giao hoặc cửa vào TMC. Không suy ra một STAR tương ứng một hành lang độc lập hay gán năng lực từ số lượng STAR.

SUP11/26 thay các trang STAR thường7C/7D và mô tả tương ứng của SUP27/25 bằng các trang7–10. Cần giữ bản đồ thay thế trang khi lựa chọn thủ tục. Không trộn các họ thủ tục và cấu hình đường CHC thành một ca nghiên cứu mà chưa có quy tắc lựa chọn.

## 3. Năng lực và nhu cầu: nguồn nào có thể dùng đến đâu?

| Nguồn | Nội dung kiểm tra được | Giới hạn sử dụng |
|---|---|---|
| [CAAV, bài công bố15/07/2026](https://caa.gov.vn/slot-vietnam/dieu-chinh-tham-so-dieu-phoi-slot-tai-cang-hang-khong-quoc-te-noi-bai-va-tan-son-nhat-20260715080653218.htm) | TSN có tham số điều phối đường CHC/đường lăn/dịch vụ bảo đảm hoạt động bay46 chuyến/giờ, 06:00–23:00 giờ Hà Nội, trong15/06–06/09/2026 | Đã hết giai đoạn áp dụng vào ngày rà soát. Đây là tham số sân bay, chưa phải Cn/Cw/Kn của TMC; không phải riêng luồng đến |
| [CAAV, bảng slot mùa Đông2025/26, công bố06/11/2025](https://caa.gov.vn/slot-vietnam/bang-du-lieu-slot-lich-bay-mua-dong-2025-2026-tai-cang-hkqt-noi-bai-va-tan-son-nhat-20251106155449686.htm) | Bảng xác nhận slot TSN gồm ngày, thứ và24 ô giờ UTC | Bối cảnh nhu cầu sân bay lịch sử; không có ID, điểm vào, thời điểm qua phân khu, loại tàu bay/hành khách từng chuyến, hoặc phân tách ARR/DEP/TMC được xác lập |
| [ENR1.9 hiện tại](https://aim.vatm.vn/images/stories/vnaic.vn/SanPhamDichVu/AIPVietNam/AIP/2026-10-01-AIRAC/html/eAIP/VV-ENR-1.9-en-GB.html) | Có MIT/MINIT, GDP và CTOT; ADP gửi các bên đã đăng ký; hướng dẫn lấy tài khoản CTOTDistributor | Quy trình được công bố không đồng nghĩa hồ sơ vận hành là bộ dữ liệu nghiên cứu mở. Không đăng nhập, xin tài khoản hoặc liên hệ đơn vị trong lượt này |

Không dùng lưu lượng đã quan sát làm năng lực tối đa; không dùng năng lực đường CHC thay năng lực phân khu. Thống kê khách/ngày hoặc sức chứa ghế không xác định số khách thực tế trên từng chuyến. Không lấy EOBT, giờ hạ cánh hay slot sân bay làm ETOT/giờ qua điểm điều tiết bằng phép đổi tên.

Nếu dùng bảng slot lịch sử, phải giữ đúng ngày và UTC, kể cả đổi ngày khi quy đổi UTC+7. Nó chỉ có thể làm căn cứ xây dựng một hồ sơ nhu cầu tổng hợp có khai báo, không trở thành dữ liệu chuyến thực bằng cách tự phân bổ cho các luồng. Ghép bối cảnh slot năm2025 với cấu trúc không phận năm2026 phải được ghi là ca tổng hợp; không gọi đó là tái lập một ngày khai thác lịch sử.

## 4. Ma trận đầu vào còn thiếu

| Thành phần cần cho ca TSN–TMC | Tình trạng sau lượt rà soát |
|---|---|
| Phiên bản nguồn theo ngày nghiên cứu | Đã xác định gói01/10/2026 và các SUP liên quan |
| Ranh giới, độ cao và phần loại trừ theo cấu hình | Có căn cứ công bố; cần chuyển thành đặc tả đúng phạm vi nghiên cứu |
| Họ thủ tục và lộ điểm | Có tài liệu; chưa xác nhận ánh xạ thành các cửa điều tiết TMC |
| Cn và Kn của từng hành lang | Chưa xác lập nguồn số liệu phù hợp |
| Cw theo diễn biến suy giảm | Chưa có chuỗi năng lực phân khu được kiểm chứng |
| Nhu cầu từng luồng/kỳ | Chưa có bộ số đếm cấp TMC như Bảng4 của Huang |
| Từng chuyến, luồng, thời điểm nhu cầu | Chưa có bộ dữ liệu cấp chuyến đáp ứng mô hình |
| Loại tàu bay, nhóm phân cách và khách từng chuyến | Chưa có bộ dữ liệu đồng bộ để xác thực |
| Đơn giá chậm tàu bay/hành khách tại TSN | Chưa hiệu chỉnh theo địa bàn; hệ số Huang đang giữ là tham chiếu nghiên cứu, không quy thành VND hoặc chi phí khai thác TSN thực tế |
| Quan hệ thời gian ETOT/CTOT với điểm điều tiết | Cần đặc tả; không chuyển ý nghĩa khoa học bằng đổi nhãn UI |
| Căn cứ đánh giá khai thác thực | Chưa có; hồ sơ nguồn không phải thẩm định nghiệp vụ |

## 5. Phạm vi nghiên cứu phù hợp để thiết kế tiếp

Khuyến nghị xem xét **ca tổng hợp theo bối cảnh TSN–TMC có nguồn**, chọn một cấu hình đường CHC và một tập luồng có ánh xạ rõ. Phần năng lực, nhu cầu và hành khách chưa có nguồn cần được khai báo, lý giải và khảo sát độ nhạy. Chưa điền chúng bằng số184,48,24/28 hoặc các hệ số hành lang của S06 rồi gọi đó là dữ liệu TSN.

Kết quả sau này chỉ có thể được diễn đạt trong phạm vi ca nghiên cứu đã định nghĩa. Muốn đánh giá mức giảm chậm thực tế tại TMC cần bộ dữ liệu vận hành và kiểm tra nghiệp vụ phù hợp. Có thể tiếp tục nghiên cứu trong khi giữ phần xác nhận này còn mở.

Giới hạn hỗ trợ hiện tại của E-MIT vẫn cần được kiểm tra khi thiết kế ca mới: tối đa6 hành lang,6 kỳ suy giảm,1000 chuyến; tổng năng lực hành lang bằng năng lực sector và miền phân cách đã chốt. Không tự gộp luồng chỉ để vượt qua validator, tăng giới hạn hoặc thay thuật toán trong lượt khảo sát nguồn.

## 6. Hồ sơ lưu và khả năng kiểm tra lại

- [Manifest truy xuất](../evidence/tsn-public-2026-10-22/retrieval-manifest.json): URL, HTTP hoặc HEAD, thời điểm UTC, kích thước và SHA256 của bản lưu. HEAD xác nhận tài nguyên tại lúc kiểm tra, không chứng minh hiệu lực khai thác.
- [Tổng hợp đánh giá nguồn](../evidence/tsn-public-2026-10-22/source-audit.json): trạng thái dữ liệu, chuỗi thay thế và những giá trị chưa được xác lập.
- Bản HTML nguyên byte và PDF chính thức lưu trong `evidence/tsn-public-2026-10-22/`; có bản render kiểm tra của SUP26/25 và bảng slot. Các trang STAR liên quan của SUP27/25 và SUP11/26 cũng đã được kiểm tra trực quan.
- Chưa rà toàn bộ NOTAM đang có hiệu lực. Không khẳng định đã hoàn tất mọi kiểm tra tin tức hàng không hiện hành hoặc mọi nguồn có thể tồn tại.
- Không sửa file sản phẩm, S06, bốn file lõi hoặc năm điểm tích hợp `/story` trong lượt này. Chỉ thêm hồ sơ nghiên cứu và script lưu nguồn công khai.
