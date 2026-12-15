"""Public, deterministic synthetic inputs; no stored solver answers."""
from copy import deepcopy

TABLE4 = [[16,14,20,6],[17,13,16,6],[10,5,7,2],[9,3,5,2],[5,4,6,2],[5,4,6,1]]
PAPER = {
    'doi': '10.1155/2019/6059608', 'normal': [16,12,15,5], 'capacity': [24,28],
    'demand': TABLE4,
    'table5': {
        'Rate-based': {'quotas': [[8,9],[7,8],[7,9],[2,2]], 'cost':1156187, 'af':121, 'td':4981, 'ad':41.2},
        'Need-based': {'quotas': [[6,9],[7,8],[8,8],[3,3]], 'cost':1136662, 'af':121, 'td':4899, 'ad':40.5},
        'E-MIT': {'quotas': [[8,5],[4,9],[9,11],[3,3]], 'cost':1069118, 'af':118, 'td':4852, 'ad':41.1},
        'ILP': {'quotas': [[9,16],[4,6],[8,4],[3,2]], 'cost':1053433, 'af':123, 'td':4830, 'ad':39.3},
    },
}

def flight(fid, cor, etot, kind='M', ordinary=100, important=0):
    return {'id':fid,'corridor':cor,'etot':etot,'type':kind,'ordinary':ordinary,'important':important}

def scenario(key, name, normals, capacities, flights, periods, source, note):
    return {'id':key,'name':name,'tau':60,'start_hour':20,'normal_capacity':sum(normals),
            'corridors':[{'id':f'COR{i+1}','normal':k} for i,k in enumerate(normals)],
            'capacities':capacities,'data_periods':periods,'alpha':1,'beta':1,
            'flights':flights,'source':source,'note':note,'profile':'equations-v1'}

def get_scenarios():
    out = [
        scenario('balanced','01 · Ít chuyến, không quá tải',[4,3],[3],
                 [flight('A01','COR1',0,'L',0),flight('A02','COR1',60,'L',0),flight('B01','COR2',0,'L',0)],2,
                 'Dữ liệu kiểm thử tổng hợp do nhóm tạo','Không quá tải ở mức đếm; RBS vẫn có thể gây chậm nếu ETOT không trùng slot.'),
        scenario('hand','02 · Một kỳ, kiểm tra bằng tay',[4,3],[3],
                 [flight('A01','COR1',0,'L',0),flight('A02','COR1',1,'L',0),flight('A03','COR1',2,'L',0),
                  flight('B01','COR2',0,'L',0),flight('B02','COR2',1,'L',0)],1,
                 'Dữ liệu kiểm thử tổng hợp do nhóm tạo','5 chuyến, 3 quota; chi phí chỉ gồm tàu bay L, 208 đơn vị/giờ.'),
        scenario('recovery','03 · Hai kỳ suy giảm và hồi phục',[4,3],[3,4],
                 [flight('A01','COR1',0,'H',180,5),flight('A02','COR1',8),flight('A03','COR1',25),
                  flight('A04','COR1',60),flight('A05','COR1',80),flight('A06','COR1',125),
                  flight('B01','COR2',0,'L',30),flight('B02','COR2',20,'L',30),
                  flight('B03','COR2',60,'L',30),flight('B04','COR2',90,'L',30)],3,
                 'Dữ liệu kiểm thử tổng hợp do nhóm tạo','Kiểm tra tồn đọng liên kỳ, bước hồi phục trong L và chi phí hành khách.'),
        scenario('zero','04 · Một kỳ năng lực bằng 0',[4,3],[0],
                 [flight('A01','COR1',0,'H',180),flight('B01','COR2',15,'M',100)],1,
                 'Dữ liệu kiểm thử tổng hợp do nhóm tạo','Không chia cho 0: kỳ đóng không có slot; chuyến chờ năng lực bình thường.'),
        scenario('baffle-empty','05 · Tập ứng viên rỗng theo Hình 6',[3,3],[0,0,0],
                 [flight('A01','COR1',0,'L',0)],3,
                 'Dữ liệu kiểm thử tổng hợp do nhóm tạo','N=0,T=3 không đặt được 2 baffles khác vị trí. Có lịch khả thi ngoài tập paper; ba pha phải báo tập rỗng.'),
    ]
    fs=[]
    for t,row in enumerate(TABLE4):
        for c,count in enumerate(row):
            for j in range(count):
                # Declared synthetic ETOT at equally spaced instants. Never tuned to Table 5.
                kind=('H','M','L')[(j+c+t)%3]
                fs.append(flight(f'BJ{t+1}{c+1}{j+1:02}',f'COR{c+1}',t*60+j*60/count,kind,
                                 {'H':180,'M':100,'L':30}[kind],5 if j%5==0 else 0))
    out.append(scenario('huang','06 · Bốn hành lang tham chiếu Huang',[16,12,15,5],[24,28],fs,6,
                        'Bảng 4: số đếm công bố; flight-level synthetic',
                        'ETOT đều trong giờ; H/M/L luân phiên; khách 180/100/30 và 5 khách quan trọng mỗi chuyến thứ 5. Không phải dữ liệu từng chuyến của tác giả.'))
    return deepcopy(out)
