# Kết quả tìm nguồn dữ liệu và mã Huang ngày 21/10/2026

Chưa tìm thấy bộ dữ liệu từng chuyến hoặc mã tác giả được xác thực cho DOI **10.1155/2019/6059608** trong các nguồn và truy vấn đã kiểm tra. Kết quả này không chứng minh dữ liệu không tồn tại hoặc tác giả không thể cung cấp. Không gửi thư hay thông điệp tới tác giả.

Nguồn chính là [bài báo trên Wiley](https://onlinelibrary.wiley.com/doi/10.1155/2019/6059608). Mục Data Availability hướng dẫn yêu cầu dữ liệu từ tác giả liên hệ. Mục 6.1 mô tả một benchmark được xây dựng tham chiếu ngày vận hành điển hình, và chương trình C; không cung cấp toàn bộ đầu vào cấp chuyến trong Bảng 4. Vì vậy có thể xin bộ benchmark gốc đã ẩn danh, hoặc generator cùng tham số và seed, thay vì mặc nhiên yêu cầu dữ liệu vận hành thực.

## Các kiểm tra bổ sung

| Nguồn | Kết quả quan sát | Giới hạn kết luận |
|---|---|---|
| Crossref API của bài chính và hai bài hội nghị tiền thân năm 2019 | Cả ba trả HTTP200; trường relation rỗng; liên kết hiện có là bài PDF/XML | Metadata không liên kết dữ liệu không có nghĩa dữ liệu không tồn tại nơi khác |
| ORCID công khai của Jinglei Huang | HTTP200; không có researcher URL hoặc kho dữ liệu/mã công khai trong profile trả về | Không suy diễn từ kho của tác giả trùng tên |
| DataCite | Truy vấn DOI và cụm tiêu đề đều trả tổng0 | Chỉ đúng với các truy vấn và chỉ mục này |
| Zenodo | Truy vấn DOI và cụm Minute-in-Trail đều trả tổng0 | Không loại trừ dữ liệu đặt tên khác |
| GitHub repository search | DOI và cụm tiêu đề trong README đều trả tổng0, incomplete_results=false | Không phải tìm toàn bộ nội dung mã yêu cầu xác thực |
| Internet Archive CDX theo prefix tải bài Hindawi | HTTP200, thấy một PDF của bài báo | Chưa thấy phụ lục trong prefix này; không loại trừ đường dẫn khác |
| Hindawi XML và Wiley supinfo | HTTP403 | Không được ghi là404 hoặc khẳng định không có phụ lục |
| Internet Archive prefix trang bài | Hết thời gian chờ | Chưa kiểm tra được, không phải kết quả rỗng |
| Figshare POST search | HTTP200 nhưng trả100 bản ghi mới không liên quan | Không dùng phản hồi này làm bằng chứng truy vấn DOI rỗng |
| Tìm theo DOI, tiêu đề, email và các miền USTC/CETC/Gitee/GitLab/Mendeley/OSF | Chưa có artifact được xác thực | Chưa tìm thấy không đồng nghĩa không tồn tại |

Nhật ký JSON, URL đầy đủ, trạng thái HTTP và SHA phản hồi được giữ tại [source-search.json](../evidence/huang-replication-2026-10-21/source-search.json); phản hồi metadata gốc nằm trong thư mục `source-metadata/` cạnh đó. Script truy xuất nằm trong `tmp/huang-replication-2026-10-21/` ở thư mục `code`.

## Điều kiện để nhận bộ dữ liệu dùng tái lập

Giữ nguyên file gốc và SHA; xác nhận nguồn từ tác giả hoặc phụ lục được xác thực. Cần từng chuyến với ID, hành lang, thời gian đầu vào, loại tàu bay và số/loại hành khách. Xác nhận mốc thời gian qua nửa đêm, toàn bộ ma trận số đếm Bảng 4, các trọng số và tập chuyến tính chi phí. Cần làm rõ quy tắc làm tròn, đồng hạng, miền quota/ILP và bước hồi phục trong L.

Chỉ có PDF hoặc chỉ có tổng184 chuyến chưa đủ xác định duy nhất đầu vào của tác giả. Bộ số Bảng5 là mục tiêu đối chiếu đầu ra, không phải dữ liệu để suy ngược hay điều chỉnh các chuyến còn thiếu.

Địa chỉ liên hệ được in trong bản bài báo năm2019 là **huangjl@mail.ustc.edu.cn**; chưa xác nhận khả năng nhận thư hiện tại. Bản nháp yêu cầu dữ liệu có thể đề nghị tác giả cung cấp benchmark gốc hoặc generator/seed và mã C nếu được phép chia sẻ. Không tự suy diễn rằng dữ liệu/mã có thể được phân phối công khai trước khi tác giả xác nhận.

Trong lúc thiếu dữ liệu gốc, có thể hoàn thiện công cụ nhập, kiểm tra nguồn và đối chiếu kết quả; trạng thái tái lập định lượng tác giả phải tiếp tục ghi chưa xác nhận.
