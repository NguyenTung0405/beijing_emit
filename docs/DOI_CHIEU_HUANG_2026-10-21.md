# Đối chiếu Bảng 5 Huang và điều kiện xác nhận tái lập

Đã có công cụ tiếp nhận đầu vào, tính mới bằng mô hình E-MIT đã chốt và đối chiếu Bảng 5. Kết quả số, kiểm chứng nội bộ và bằng chứng nguồn được đánh giá riêng. Hiện chưa xác nhận tái lập định lượng tác giả: chỉ có PDF, chưa có bộ benchmark từng chuyến hoặc generator/mã tác giả được xác thực.

## Cách sử dụng

1. Mở ứng dụng bằng `MO_WEB.cmd`, vào `/lab`, chọn **06 Đối chiếu Huang**. Mục **Đối chiếu kết quả E-MIT của Huang** nằm đầu trang.
2. Mặc định công cụ nạp rõ nhãn **mẫu tổng hợp S06**. Bấm **Đối chiếu Bảng 5** để tính từ đầu, không lấy kết quả chứa trong file nhập.
3. Xem riêng các điều kiện: đầu vào hợp lệ; cấu hình và số đếm Bảng 4; kiểm chứng nội bộ; nguồn tác giả; quy ước tác giả. Ba điều kiện đầu đạt không tự mở hai điều kiện sau.
4. Bảng kết quả có ba cột: số Huang công bố; E-MIT bộ giải tính mới; hậu kiểm quota E-MIT công bố trên cùng đầu vào. Hậu kiểm quota được tính và kiểm chứng riêng, không thay nghiệm bộ giải.
5. **Mở lịch đã tính** chỉ nạp bundle của bộ giải vào mô phỏng. **Hồ sơ đối chiếu** xuất trạng thái, dữ liệu, lịch, SHA và các sai khác.
6. Trong **Đầu vào và nguồn khai báo**, có thể nhập JSON, dùng đầu vào đang xem hoặc tải mẫu tiếp nhận dữ liệu tác giả. Mẫu tiếp nhận cố ý để `flights=[]`, `alpha=null`, `beta=null`; cần điền từ nguồn có bằng chứng trước khi chạy. Công cụ không tự điền dữ liệu còn thiếu.

Đối chiếu dùng đầu vào riêng của panel, không tự lấy kịch bản đang hiện ở thanh đầu trang. Khi sửa/nhập dữ liệu, hồ sơ cũ mất hiệu lực ngay; phản hồi đến muộn không được hiện thành kết quả của đầu vào mới. Nếu server đã chạy từ trước khi có API này, cần mở lại launcher hoặc dùng server mới.

## Các điều kiện được kiểm tra

| Điều kiện | Cách xử lý |
|---|---|
| Đầu vào hỗ trợ | Dùng nguyên validator của mô hình; thiếu ETOT/type/khách/trọng số thì từ chối, không tạo mặc định |
| Bảng 4 | Kiểm tra từng ô số đếm, đúng thứ tự COR1…COR4, normal16/12/15/5, Cn48, năng lực24/28, kỳ60phút, mốc20h và sáu kỳ dữ liệu |
| Nội bộ | Chạy mới ba pha và verifier hiện hữu; giữ nguyên trạng thái chưa đủ chứng cứ/chạm giới hạn |
| Nguồn tác giả | Metadata hoặc cờ `original=true` chỉ là tự khai; chưa có bộ nguồn gốc được đăng ký sau kiểm tra độc lập |
| Quy ước tác giả | Fctl, trọng số, L hồi phục, miền quota, baffles/DP, đồng hạng và đối chứng còn cần xác nhận |
| Khớp số | Chỉ là quan sát riêng, không chứng minh nguồn hoặc tương đương chương trình tác giả |

Ngay cả nếu các số trùng hoàn toàn, trạng thái tổng vẫn chưa xác nhận tái lập khi nguồn và quy ước chưa được kiểm tra. Kết quả người nhập đặt trong `results` hoặc `verification` không được dùng làm kết quả tính. Đổi tên, khai báo nguồn hoặc đảo thứ tự các bản ghi tổng hợp không biến chúng thành dữ liệu tác giả.

Không tự ánh xạ tên hành lang khác, đổi đơn vị thời gian, làm tròn ETOT, thêm chuyến hoặc bổ sung hành khách. Một bộ dữ liệu gốc cần chuyển định dạng phải có ánh xạ và bằng chứng riêng; không chuẩn hóa ngầm để chạy qua điều kiện.

## Chẩn đoán hiện tại

| Chỉ số | Huang công bố | E-MIT trên S06 tổng hợp | Hậu kiểm quota công bố trên S06 |
|---|---:|---:|---:|
| Cost | 1.069.118 | 930.942,264648 | 948.941,814366 |
| TD, phút | 4.852 | 7.339,25 | 7.477,5 |
| AF, chuyến | 118 | 164 | 162 |
| AD, phút/chuyến chậm | 41,1 | 44,751524 | 46,157407 |

Quota bộ giải vẫn là `[[8,10],[1,9],[13,5],[2,4]]`; quota tham chiếu dùng trong hậu kiểm là `[[8,5],[4,9],[9,11],[3,3]]`. Không thay quota bộ giải bằng quota tác giả.

Các kết quả cho thấy áp dụng quota công bố lên dữ liệu hiện tại vẫn chưa tái lập số Bảng 5. Chúng không đủ để xác định chính xác phần nào khác chương trình tác giả vì dữ liệu từng chuyến và một số quy ước còn chưa được xác nhận.

Cost và TD được so ở độ chính xác nguyên, AD một chữ số thập phân, AF nguyên chính xác. Phép so dùng phân số và quy tắc half-up công khai; đây là quy tắc đối chiếu của công cụ, chưa được tác giả xác nhận. Giá trị chính xác và độ lệch được lưu trong JSON; không dùng ngưỡng tùy ý như “lệch dưới1% là đạt”. Giá trị binary64 hiển thị có thể che một chênh lệch rất nhỏ của phân số; công cụ không sửa phân số để làm đẹp phép làm tròn.

Need-based* được ghi đúng là biến thể hiện hành. Cột ILP chỉ là số tác giả công bố, không giả thành phép tính đã chạy: quota ILP có16 bằng normal16, ngoài miền nghiêm ngặt đang giữ. Không nới miền để ép khớp.

## Bảo toàn hồ sơ đầu vào

- **SHA văn bản JSON đã nộp:** HTTP tính trên chính văn bản UTF-8 gửi lên, giữ BOM/CRLF của file đến khi người dùng sửa. SHA này nhận diện văn bản, không xác thực tác giả.
- **SHA scenario:** theo quy tắc API hiện hữu; giữ phân biệt cách biểu diễn JSON của đầu vào.
- **SHA dữ liệu chuyến theo ngữ nghĩa:** sắp ID trên bản sao và chuẩn hóa biểu diễn số ETOT bằng phân số chỉ để nhận diện dữ liệu. `0` và `0.0` được nhận là cùng giá trị, nhưng không làm tròn hoặc sửa dữ liệu gửi cho mô hình.
- **File gốc trong CLI:** giữ nguyên byte tại `submitted-original.json`, kèm SHA. `input.json` là bản JSON đã đọc để thuận tiện kiểm tra. File xuất web chứa SHA và bundle, không tự là bản lưu nguyên byte của file gốc.

## Chạy ngoài trình duyệt

Nhấp đúp **DOI_CHIEU_HUANG.cmd** trong thư mục `code`. Mỗi lần chạy tạo thư mục mới dưới `output/huang-replication-runs/`, mặc định chỉ chẩn đoán mẫu tổng hợp, kèm mẫu tiếp nhận còn trống.

Chạy với file có nguồn đã khai báo:

```powershell
python CONG_CU/doi_chieu_huang.py --input "C:\duong-dan\huang-input.json"
```

Hoặc dùng module với thư mục mới tự chọn:

```powershell
python -m beijing_emit.huang_replication --input "C:\duong-dan\huang-input.json" --output output/Huang_doi_chieu_lan_02
```

Thư mục không rỗng bị từ chối để không trộn các lần chạy. `blocked_missing_original_data` là kết quả chẩn đoán trung thực, không phải lý do tự sinh thêm dữ liệu.

## Tìm nguồn và việc cần tiếp tục

[Nhật ký tìm nguồn ngày21/10/2026](NGUON_HUANG_2026-10-21.md) ghi các nguồn đã kiểm tra, trạng thái HTTP và giới hạn kết luận. Chưa tìm thấy artifact được xác thực; không kết luận dữ liệu không tồn tại. Paper mô tả benchmark xây dựng tham chiếu một ngày vận hành điển hình, nên có thể xin benchmark gốc đã ẩn danh hoặc generator cùng tham số/seed, không mặc nhiên coi toàn bộ bản ghi là dữ liệu vận hành thực.

Đã chuẩn bị bản nháp yêu cầu dữ liệu ở `output/huang-replication-2026-10-21/DRAFT_DATA_REQUEST.txt` trong thư mục `code`; chưa gửi thư. Nguồn gốc và quy ước cần được rà soát trước khi bổ sung registry xác thực. Công cụ hiện không cung cấp nút tự xác nhận nguồn tác giả.

Khi có đầu vào gốc, cần đối chiếu quota và Cost/TD/AF/AD ở độ chính xác công bố, kiểm chứng lịch, ghi rõ sai khác hoặc đồng hạng có bằng chứng. Không tự sửa mô hình để đạt số mong muốn. Chỉ sau mốc được xác nhận này mới dùng tên “tái lập định lượng Huang”; trước đó, mô tả là “hiện thực và kiểm chứng theo các giả định đã công khai”.

Đã sửa riêng lỗi diễn đạt pha3 khi `resource_limit`: giao diện báo chưa hoàn tất tìm kiếm, không suy ra không có đường. Bốn file lõi, kết quả sáu fixture và năm vị trí `/story` tiếp tục được bảo toàn.

## Kiểm tra bàn giao

Đạt 140 kiểm thử tự động; 11 kiểm tra Edge cho nhập dữ liệu, SHA, khai báo nguồn giả, số đầu ra giả, dữ liệu thiếu/sai, phản hồi đến muộn, mở lịch và thông báo chạm giới hạn; 15 kiểm tra hồi quy bộ Huang. Không có lỗi trang/console hoặc yêu cầu tài nguyên trang ra ngoài loopback trong các luồng đã thử. Có 22 kiểm tra bảo toàn đạt. Kiểm tra Edge dùng engine cài trên máy ở chế độ headless, không thay thế đánh giá trình chiếu trực tiếp.

[Hồ sơ nghiệm thu và SHA nguồn](../evidence/huang-replication-2026-10-21/acceptance.json) · [Kiểm tra đối chiếu trên Edge](../evidence/huang-replication-2026-10-21/browser/browser-report.json) · [Bảo toàn mô hình và story](../evidence/huang-replication-2026-10-21/preservation.json).
