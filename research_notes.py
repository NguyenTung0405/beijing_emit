"""Display the supplied comparison, with qualifications from direct source review."""
from pathlib import Path

QUALIFICATIONS={
 'H01':'Paper §3.1/tr5 nói xác định Fctl theo Tfc nhưng không cho thuật toán lọc đầy đủ. Đây là giới hạn chưa xác minh, chưa đủ để kết luận chắc chắn code sai cửa sổ.',
 'H02':'Giữ hai thước đo riêng: cân bằng số đếm và hết tồn theo slot. Chưa chứng minh một trong hai trùng cách code C tác giả xác định Trec.',
 'H08':'Cộng hai nhóm hành khách là chi tiết hóa có căn cứ; paper không cho dữ liệu từng chuyến để kiểm tra tương đương số.',
 'H10':'(12)/tr6 có chỉ số T+1 chưa định nghĩa trực tiếp; phục hồi về Kn/tr4 hỗ trợ quy ước hiện tại. Table7/tr12–13 vẫn mâu thuẫn. Không gọi cách kể phục hồi là tác giả đã nói tường minh.',
 'H11':'Algorithm1/tr6–7 in Aw ≤ T·Kn, khác code T·(Kn−1) ưu tiên (7). v(0) có chi phí thật và empty prefix0 là quy tắc hiện thực cần công bố.',
 'H12':'Đã xem Hình6/tr8: 6 phương án so với10 weak compositions của N3,T3. Thiếu cả4 phương án có kỳ giữa0. Không mở rộng miền trong bản này.',
 'H13':'Theo mô tả đồ thị §4.3/tr8–9 và kiểm chứng min trong tập; chưa chứng minh tương đương chương trình C chưa công bố.',
}

NOTES=[]
source=Path(__file__).resolve().parent/'docs/references/v013/DOI_CHIEU_HUANG_E_MIT_V012_UI_2026-10-19.md'
for line in source.read_text(encoding='utf-8').splitlines():
    if not line.startswith('| H'):continue
    fields=[x.strip() for x in line.strip('|').split('|')]
    if len(fields)!=5:continue
    id_,paper,current,impact,proposal=fields
    NOTES.append({'id':id_,'paper':paper,'current':current,'impact':impact,'proposal':proposal,
                  'review':QUALIFICATIONS.get(id_,'Đối chiếu mã và nguồn theo báo cáo; giữ quy ước hiện tại, không thay lõi.'),
                  'classification':'Cần diễn đạt có điều kiện' if id_ in ('H01','H02','H08','H13') else 'Giới hạn/quy ước đã công bố'})
