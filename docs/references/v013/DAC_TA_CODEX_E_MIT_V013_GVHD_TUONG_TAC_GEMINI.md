# ĐẶC TẢ TÍCH HỢP CHO CODEX — E-MIT BEIJING v0.1.3-GVHD

**Mục tiêu:** Kết hợp lớp khoa học đã kiểm chứng của `v0.1.2-ui` với trải nghiệm giáo dục trực quan lấy cảm hứng từ trang HTML Gemini, tạo một website vừa để học hiểu E-MIT, vừa để trình diễn trước GVHD. Không viết lại sản phẩm từ đầu và không thay bộ giải khoa học bằng công thức minh họa.

## 0. Nguồn tài liệu phải đọc trước khi triển khai

1. `beijing_emit-0.1.2-ui.zip`: baseline sản phẩm nghiên cứu; `model.py`, `solver.py`, `verifier.py`, `scenarios.py`, `server.py`, frontend hiện hành, toàn bộ tests/docs/evidence.
2. `e_mit_air_traffic_flow_management_interactive_academy.html`: **tài liệu tham khảo UX/UI và cách giảng giải**, KHÔNG phải nguồn thuật toán hay dữ liệu khoa học.
3. `DOI_CHIEU_HUANG_E_MIT_V012_UI_2026-10-19.md`: hồ sơ kiểm toán 25 vấn đề giữa Huang và `v0.1.2-ui`; tự kiểm chứng lại các kết luận quan trọng trước khi tác động code.
4. PDF gốc Huang et al. (2019), *Generalized Method of Modeling Minute-in-Trail Strategy for Air Traffic Flow Management*, DOI 10.1155/2019/6059608; đối chiếu nguyên bản các phương trình (1)–(14), Bảng 2–7 và Hình 1–10.
5. Tài liệu acceptance và changelog v0.1.2-ui.

Trước khi sửa hãy viết `docs/KE_HOACH_V013.md` trình bày phạm vi, ưu tiên, các rủi ro học thuật và các file dự kiến sửa. Sau đó chủ động triển khai theo đặc tả, trừ khi gặp quyết định làm thay đổi định nghĩa nghiên cứu cần hỏi người dùng.

## 1. Nguyên tắc không được vi phạm

- **Đóng băng khoa học mặc định**: giữ nguyên kết quả solver, phương trình và kịch bản `v0.1.2-ui`; tag, archive cũ bất biến, có rollback. Không làm E-MIT thắng bằng sửa dữ liệu, trọng số hoặc thứ tự xử lý.
- Không sao chép các công thức/chi phí thay thế mang tính trình diễn của Gemini vào lõi nghiên cứu.
- Mọi chỉ tiêu **nghiên cứu** (quota E-MIT, CTOT, delay, Cost, L, J, AF, backlog, recovery) phải từ backend tính lại trên bộ đầu vào hiện hành. Nếu chỉ làm thử nghiệm trực quan phía trình duyệt, gắn nhãn **MINH HỌA, KHÔNG PHẢI KẾT QUẢ SOLVER** và không hiển thị Cost/J giả.
- Ba lớp dữ liệu phải tách bạch và hiện rõ nguồn: `Kết quả tính từ bộ đầu vào hiện tại`; `Số liệu tác giả công bố`; `Ví dụ tổng hợp/giả định học tập`. Không vẽ chung thành một chuỗi thực nghiệm.
- Chính xác trong giới hạn hiện thực: Animation mô tả lịch CTOT (hoặc thời điểm tương đối đã được định nghĩa rõ), **không phải quỹ đạo 4D, thời điểm cắt biên sector, radar giám sát thực tế hay xác nhận bảo đảm phân cách trong không phận**.
- Phân biệt MIT theo **Eq. (5)** với slot interval theo **Eq. (8)**; không lấy công thức radar của Gemini `max(τ/K, t_sep)` thay Eq. (5) của Huang (tỷ số τ/(2K) với làm tròn và ràng buộc wake).
- Không che giấu các vấn đề chưa thống nhất trong paper: tính L có/không có phục hồi, quota `<` hay `<=`, thuật toán baffles, `Fctl`, Need-based*, giới hạn tối ưu toàn cục, thiếu dữ liệu cấp chuyến Bắc Kinh.
- Không triển khai TSN TMC trong bản này; không tự chế GIS/sector shape được gọi là bản đồ không phận thật.

## 2. Giá trị cần học từ trang Gemini — lấy Ý TƯỞNG, không lấy phép tính

### Nên học

- Dashboard nền tối phong cách radar chuyên nghiệp; tương phản rõ, bố cục 1920×1080; giữ một lựa chọn sáng/tối dễ đọc nếu phù hợp.
- Canvas/SVG mô tả một sector dạng sơ đồ và **số lượng hành lang theo kịch bản** (S02/S03 hai hành lang, S06 bốn); màu hành lang ổn định trong mọi bảng/đồ thị/radar.
- Quota slider, lựa chọn kỳ, điều chỉnh thông số; thay đổi trực quan ngay nhưng phải tuân thủ ranh giới mô phỏng khoa học.
- Biểu đồ Demand–Capacity–Scheduled–Backlog qua thời gian; bảng theo kỳ đồng bộ hover/click và timeline.
- Timeline RBS: hiển thị ETOT, slot, CTOT, delay, Cost từng chuyến; tương tác chọn một chuyến để highlight nhất quán trên hình và bảng.
- Ba màn hình DP / 0–1 baffles / Graph search với giải thích theo bước từ kết quả trace **thật**.
- Sổ tay ký hiệu công thức tại chỗ và liên hệ paper; có thể thêm quiz ít câu nếu xong phần quan trọng.
- Cho đổi chỉ tiêu biểu đồ (Cost, TD, AF, L, J) và lọc theo phương pháp, nhưng luôn hiển thị cả trường hợp E-MIT kém hơn.

### TUYỆT ĐỐI KHÔNG học về kết quả khoa học

- Gemini `runPhase1DP()` dùng hàm `standaloneCost()` với `backlog² * 1150`, `weight` hiệu chỉnh cho giống Table 5: đây không phải hàm `v_i^j` của Huang.
- Gemini `DAG_CANDIDATES`, đường `selectedDagIndices=[1,1,1,1]` và nút `Find Optimal Shortest Path` đã hard-code: không phải solver tìm nghiệm thật.
- Gemini `renderSensitivityChart()` chứa các dãy dữ liệu giả định cho Fig. 9–10. Không ghi 'Huang Figure' cho số không truy vết; không dùng các dãy ấy trong công trình.
- Radar Gemini luôn vẽ ba máy bay mỗi hành lang chuyển động theo timestamp, không theo CTOT. Không dùng làm flight-level playback.
- Gemini `vip` áp một giá hành khách cho toàn bộ chuyến. Giữ hai số lượng `ordinary/important` riêng của hiện thực Python.
- Cách hiện MIT bằng `τ/K` bị lẫn với Eq. (8); có nơi làm tròn thủ công theo bảng. Giữ MIT từ backend và giải thích khác slot.
- Các preset/hình mô tả 0–1 nếu hard-code một mapping cho Fig. 6 phải phân biệt 'ví dụ trong paper' với 'trace solver hiện tại'.

## 3. Kiến trúc hai chế độ để tránh nhập nhằng

### Chế độ A — KHÁM PHÁ / HỌC TƯƠNG TÁC (Interactive Academy)

Đối tượng: người mới học, giảng viên muốn thử đổi dữ liệu. Cho phép chọn kịch bản, kỳ, số chuyến, năng lực; xem ngay hình minh họa mất cân bằng. **Không gọi các giá trị tham số đang kéo là nghiệm tối ưu E-MIT khi chưa nhấn TÍNH và nhận kết quả mới.**

Nếu người dùng điều chỉnh **số chuyến**:
- Nhu cầu được đếm từ danh sách chuyến có ETOT/type/passenger thật trong kịch bản. Muốn tạo thêm chuyến phải có lựa chọn tường minh: sinh bộ chuyến **tổng hợp** với seed cố định, quy tắc ETOT, type/pax được hiển thị. Không chỉ sửa một số Demand trong JS còn backend giữ danh sách chuyến cũ.
- Cho phép chế độ đơn giản chọn subset chuyến hiện có hoặc nhập tổng hợp có cấu hình; không cần ép S06 hỗ trợ tùy ý 1–1000 chuyến ngay phiên đầu.
- Preview tức thời có thể dùng công thức bảo toàn luồng ở mức tổng hợp nhưng gắn nhãn `minh họa cân bằng kỳ`; Cost/CTOT/J chỉ xuất hiện sau khi gọi backend chạy lịch cấp chuyến thực.

Nếu người dùng điều chỉnh **quota thủ công**:
- Phân biệt `thử phương án quota do người dùng chọn` với `quota do E-MIT tối ưu`. Đánh giá quota bằng lịch CTOT/backend và kiểm tra tính hợp lệ nếu triển khai endpoint độc lập. Nếu không kịp, chỉ vẽ tỷ lệ và thông báo `Chưa đánh giá Cost/J`; tuyệt đối không bịa số.
- Tổng quota theo kỳ phải thỏa Capacity; phát hiện quota vượt giới hạn và giải thích ràng buộc, không âm thầm chặn hoặc chuẩn hóa số không báo.

### Chế độ B — NGHIÊN CỨU / KIỂM CHỨNG (Research Lab)

- Chạy backend `solver.py` nguyên bản, hiển thị input hash/run-id, status, phương pháp, các quy ước đã áp dụng, validation.
- So sánh E-MIT / Rate-based / Need-based* trên cùng bộ input, cùng scheduler. Khi một phương án không có nghiệm, hiển thị rõ `không có ứng viên trong thuật toán hiện tại` thay vì 0 hoặc kết quả giả.
- Hiển thị các đầu ra `Cost`, `TD`, `AF`, `AD`, `L`, `J`, `Trec`, quota và thời gian; kèm sai khác và tỷ lệ có điều kiện mẫu số.
- Khi sửa đầu vào, tất cả biểu đồ, radar, trace từ lần chạy trước phải được đánh dấu stale/không còn hiệu lực, không thể gắn nhầm số cũ với đầu vào mới.
- Giữ verifier độc lập, bảng kiểm tra và xuất hồ sơ JSON/audit trail.

Có thể dùng một nút/chế độ trên header và giao diện con, không nhất thiết hai ứng dụng riêng.

## 4. Bố cục màn hình đầu tiên — trình chiếu 1920×1080

Ưu tiên phần 'above fold' không phải là bảng số lớn:

1. Header gọn: tên phiên bản, scenario, nguồn dữ liệu, trạng thái kết quả, cách chọn HỌC / NGHIÊN CỨU.
2. **Tóm tắt bài toán**: 4 KPI lớn `Normal C_n`, `New Demand D_t`, `Actual/Reduced C_t`, `Demand–Capacity Gap`; thêm Backlog carry-in ở một nhãn riêng (đừng gọi Gap là Backlog). Ví dụ S02: 7, 5, 3, +2.
3. Thông điệp tự tạo từ input: `Nhu cầu vượt năng lực trong kỳ; cần điều tiết ...`. Không hard-code riêng S02.
4. Khu mô phỏng lớn và sắc nét chiếm khoảng nửa đến 2/3 chiều ngang, cạnh bên là quota/corridor và một biểu đồ nhỏ hoặc thông tin chuyến đang chọn.
5. Bảng đối chiếu Cost/TD/AF/L/J để dưới phần mô phỏng hoặc trong tab riêng để tránh đẩy radar xuống cuối trang.
6. Nội dung chi tiết (chuyến, đồ thị kỳ, trace, audit) nằm ở các tab xuống dưới; không để trang chủ quá dày như HTML Gemini.

Phong cách: navy/teal/cyan kết hợp amber khi vượt năng lực, chuyển động tinh tế, typography và đơn vị rất dễ đọc. Không sử dụng màu sắc là cách duy nhất phân biệt trạng thái; hỗ trợ bàn phím và chú giải. Tải được hoàn toàn khi offline trên Windows: không phụ thuộc CDN Tailwind, Google Fonts, Font Awesome. Không bắt buộc dùng thư viện đồ thị bên ngoài; nếu dùng, đóng gói local.

## 5. Radar sector, chuyển động và chọn chuyến

- Số hành lang và máy bay xuất phát từ dữ liệu scenario/result thật, không cố định bốn hoặc ba biểu tượng mỗi hành lang.
- Sơ đồ rõ là **schematic**, không phải không phận thực Bắc Kinh/TSN. Cửa/điểm đánh dấu là minh họa CTOT/metering, không tuyên bố cắt biên phân khu.
- Tàu bay hiển thị rõ hơn v0.1.2-ui, có mã chuyến khi chọn/hover, màu trạng thái chờ CTOT / sắp đến CTOT / đạt CTOT.
- Play/Pause/Reset, tốc độ 1×/5×/15×/30×, tua thời gian, nhảy tới đầu/cuối kỳ suy giảm, phục hồi, chuyến được chọn hoặc lúc có tồn đọng lớn nhất.
- Thời gian trên radar, bảng CTOT, tooltip, biểu đồ và bảng tồn đọng phải đồng bộ khi tua.
- Nếu cần dùng chuyển động trong 6 phút trước CTOT như baseline, ghi rõ cửa sổ đó chỉ là **quy ước hoạt ảnh**, không phải flight time. Không để animation tự suy ra va chạm hoặc throughput sector.
- Khi thay đổi kịch bản, tất cả selection và trạng thái điều khiển được reset hợp lý.

## 6. Biểu đồ thời gian và trực quan hóa khoa học

### Biểu đồ chính
- Trục X theo kỳ: các chuỗi `New Demand`, `Available Capacity`, `Scheduled CTOT`, `Backlog End`; nhấn màu/miền giai đoạn suy giảm và phục hồi.
- Hover/click vào kỳ: tooltip có `C_n, C_t, D_t, Backlog In, Available Demand, Scheduled, Backlog Out, quota theo hành lang`, giải thích dùng cùng biên kỳ `[start,end)`.
- Đơn vị chính xác; tránh chồng đường và thanh khó đọc. Có thể dùng bar nhóm + đường backlog, bật tắt chú giải và lọc hành lang.
- Không tự dùng `min(D+Backlog,C)` để khẳng định lịch RBS luôn phục vụ đúng số chuyến: trường hợp slot trống/ETOT muộn phải dùng scheduled thật từ solver. Công thức aggregate chỉ dùng trong chế độ giáo dục được gắn nhãn.

### Đồ thị so sánh và độ nhạy
- Cost/TD/AF/L/J/Recovery cùng bộ input, tooltip, biểu thị cả metric E-MIT kém hơn đối chứng. Tuyệt đối không có header "-8.1%" cố định như Gemini.
- Sensitivity theo Reduced Capacity hoặc alpha/beta chỉ khi backend có thật sự chạy lại các điểm dữ liệu. Mọi điểm có input hash và metadata, không sử dụng mảng số tự vẽ.
- Biểu đồ paper Huang (Table 5–7, Figures 9–10): nếu trích xuất số có kiểm chứng, thể hiện riêng 'số công bố', dẫn nguồn, phương pháp số hóa/độ chính xác nếu cần. Không gọi các dãy của Gemini là dữ liệu paper.

## 7. Tab học thuật toán ba pha — điều khiển và trace thật

### Pha 1 — DP
- Hiện SC = tổng C_w từng kỳ; bảng `v_i^j` tính theo pooled RBS, bảng `V_i^j` trạng thái DP, trace/backtrack và A_w của từng hành lang.
- Click vào ô `v_i^j` -> mở bảng từng chuyến, ETOT → slot → CTOT → delay → unit_rate → Cost. Gắn nguồn `§4.1, Eq.(8–11),(13)`.
- Với S03, kỳ vọng `v_1^6=4881.53`, `v_2^1=7116.67`, tổng surrogate `11998.20` (chỉ như regression fixture, không hiển thị hard-code).
- Phân biệt `surrogate cost trong pha 1` với `final cost sau pha 3`.

### Pha 2 — 0–1 baffles
- Trực quan chuỗi bit và vị trí baffles, chuyển từng bước `10→01`, quota ứng viên, các ứng viên bị loại theo giới hạn. Dữ liệu lấy từ trace actual solver; hình paper có thể làm một ví dụ giáo dục riêng, được gắn nhãn.
- S03: COR1 (3,3) sau lọc, COR2 (0,1)/(1,0), lý do lọc có chứng cứ.
- Với T>=3, không quảng cáo baffles đã liệt kê đầy đủ mọi weak composition, bởi đây là một điểm chưa thống nhất đã phát hiện.

### Pha 3 — Modified Shortest Path
- Đồ thị node/edges thực từ ứng viên phase2 (với bài toán nhỏ), hover cost/load, tô nhánh đạt và bị loại, phần quota sum từng kỳ.
- Nút 'Tìm đường' phải thật sự dùng kết quả solver/đánh giá lại, không chọn chỉ số nút cố định như Gemini. Nếu backend đã chạy trước, có thể là playback trace tìm kiếm đã lưu, ghi rõ `phát lại phép tính đã chạy`.
- Có giới hạn số node, tránh treo khi S06; khi quá lớn dùng tóm tắt + bộ lọc + trace thay vì vẽ một DAG không kiểm soát.
- Không khẳng định tối ưu toàn cục; nếu oracle nhỏ có thì hiển thị riêng miền kiểm chứng.

## 8. Tab kiểm chứng và các bất đồng với paper

- Bảng `Paper quy định` / `v0.1.2-ui triển khai` / `ảnh hưởng` / `quy ước đang xét`, có nguồn Eq/Table/Page. Liên kết file audit 25 vấn đề, không viết lại thành kết luận chắc chắn hơn nguồn.
- So sánh `L_with_recovery` và `L_imbalance_only` **đánh giá trên quota đã cố định**, không tự coi như tái tối ưu solver theo L mới; nêu rõ Bảng 7 load=0 khác nghĩa.
- S03: có nghiệm liệt kê toàn cục J=13042.87 so với ba pha 13712.20, gap 669.33; chỉ hiển thị là `oracle cho bài toán nhỏ trong miền được liệt kê`, không gọi là ILP Gurobi tác giả.
- S01: Cost=0 nhưng J(E-MIT)>J(Rate) theo α=β=1; hiển thị trung thực.
- S05: `infeasible_candidates` không đồng nghĩa `không tồn tại lịch khả thi` trong không gian rộng hơn.
- S06: 184 chuyến là dữ liệu synthetic tham chiếu số đếm Bảng 4; không phải Table 5 tái lập; `Need-based*` là biến thể có quy ước bảo toàn năng lực; 'ILP Huang' chỉ là số paper, không phải solver nội bộ.
- Xuất/ghi nhớ input hash, mode, conventions, validation status, paper comparison context.

## 9. Phạm vi và ưu tiên thực hiện

**P0 — BẮT BUỘC TRƯỚC BÁO CÁO:**
1. Phong cách và bố cục desktop hấp dẫn hơn, radar lớn và đồng bộ CTOT thật.
2. Bốn thẻ bài toán + demand/capacity/backlog chart theo thời gian thật.
3. **Điều khiển số chuyến cơ bản (bắt buộc):** trong phạm vi mỗi scenario, cho chọn số chuyến đang xét bằng cách chọn một tập con xác định, minh bạch của danh sách chuyến có sẵn (cho xem cụ thể các mã bị loại/giữ). Mỗi lựa chọn tạo một **bộ đầu vào dẫn xuất mới**, cập nhật Demand từ ETOT và phải chạy lại solver để hiện CTOT/Cost/J; không chỉ đổi số hiển thị. Có preset trở về bộ S02/S03/S06 nguyên bản. Nếu điều khiển đơn giản không đủ đại diện theo hành lang/kỳ, phải cho chọn theo hành lang/kỳ hoặc giải thích giới hạn.
4. Trình diễn S02 và S03 có công cụ xem CTOT, chi phí từng chuyến, kết quả đối chứng; khoanh rõ nguồn dữ liệu.
5. Tab thuật toán cho phép truy xem `v_i^j`, DP, baffles và lý do lựa chọn; ít nhất S02/S03 minh bạch đầy đủ.
6. Giữ verifier và các giới hạn nghiên cứu; không hồi quy kết quả.

**P1 — NÊN LÀM NẾU P0 ỔN:**
1. Mở rộng điều khiển số chuyến **vượt ngoài tập chuyến có sẵn** thông qua synthetic flight generator minh bạch (seed, ETOT, type, pax), có kiểm tra hiệu năng.
2. Sandbox quota người dùng chọn + backend đánh giá lịch và hàm mục tiêu, không ghép với quota E-MIT.
3. Tùy chọn so L có/không phục hồi và đối chứng oracle S03; chỉ post-evaluation.
4. Đồ thị sensitivity backend thật, tab kịch bản demo theo thứ tự để báo cáo.

**P2 — TÙY THỜI GIAN:** Theme switch, quiz, xuất HTML bản báo cáo, thêm các animation/đồ thị nâng cao; không làm nếu ảnh hưởng ổn định P0.

**KHÔNG LÀM ở v0.1.3:** đổi chính thức `<` thành `<=` trong solver, sửa chính sách Fctl, đổi thuật toán baffles, tự nhận tái lập Table 5 hoặc viết lại ILP quy mô lớn; trừ khi có phê duyệt riêng và nhánh so sánh được kiểm thử.

## 10. Kiểm thử nghiệm thu cụ thể

- Toàn bộ **40/40 tests baseline phải đạt**; bổ sung tests mới cho UI calculation / API và kiểm thử stale state, invalid quota, zero-capacity, empty candidates.
- Baseline `model.py`, `solver.py`, `verifier.py`, `scenarios.py` giữ checksum như v0.1.2-ui trong chế độ khoa học mặc định. Nếu thêm endpoint sandbox phải làm rõ module mới, không đổi semantics baseline.
- Kết quả cũ tất cả 6 scenario E-MIT/Rate/Need* giữ nguyên; so sánh regression tự động.
- **S02:** Normal=7, Demand=5, Reduced=3, Gap=2, COR1=2/COR2=1, Cost≈506.1333, TD=146, L=8 theo baseline.
- **S03:** capacity (3,4), E-MIT COR1=(3,3)/COR2=(0,1), Cost=13706.2, TD=347, L=6; Rate COR1=(2,2)/COR2=(1,2); oracle J≈13042.87, E-MIT J≈13712.20.
- **S05:** không gọi kết quả không có ứng viên là 'bài toán bất khả thi'. **S06:** hiển thị disclaimer dữ liệu tổng hợp, không mix Table 5.
- Đổi kỳ trên slider => số liệu, radar, đồ thị, bảng đúng cùng kỳ; thay input => UI cũ stale ngay; tự tính lại => có input hash mới.
- 1920×1080 trên Edge Windows, kiểm tra 1366×768 và kích thước nhỏ; zoom 100%, không tràn, không cắt legend/tooltip; ảnh chụp S02/S03/S06; không lỗi JS Console.
- Ngoại tuyến thật: tắt internet, trang vẫn đủ CSS/icon/font; backend local vẫn hoạt động.
- Điểm số liệu trong các đồ thị scientific phải có provenance: field/result nào, endpoint nào, run id nào. Không được có các dãy metric nghiên cứu hard-coded để vẽ đẹp.

## 11. Bàn giao

1. `v0.1.3-GVHD` tag/commit và full ZIP cùng SHA256, acceptance JSON/Markdown, changelog so với v0.1.2-ui.
2. Danh sách module đã làm P0/P1/P2 và phần chưa làm, không báo đạt nếu chưa nghiệm thu.
3. Ảnh chụp trước/sau, screenshots cả hai chế độ ở 1920×1080, hình radar phát/đứng, đồ thị, pha 1/2/3 và trường hợp lỗi.
4. Báo cáo truy vết khoa học `docs/NGUON_DU_LIEU_VA_GIOI_HAN.md`, phân biệt dữ liệu Gemini/UI minh họa, paper công bố, solver trả về và synthetic.
5. Kịch bản trình diễn GVHD 8–10 phút: S02 phép tính tay → S03 chi phí và ba pha → S06 quy mô tham chiếu và giới hạn.
6. Hướng dẫn chạy trên Windows (lệnh đơn giản, không internet, chỉ cần local server).

**Tiêu chí kết thúc:** Website mang cảm giác trực quan, dễ thao tác như Gemini; nhưng mọi kết quả dùng để kết luận khoa học đều xuất phát từ mô hình E-MIT Python kiểm chứng được. Nếu phải chọn, ưu tiên độ đúng/truy vết trước hiệu ứng đẹp.
