"""Build from https://download.geonames.org/export/dump/VN.zip (CC BY 4.0).
Usage from src: python scripts/build-vn-places.py .local/launch/geonames-vn.zip
"""
import json
import sys
from pathlib import Path
from zipfile import ZipFile

regions = dict(item.split(' ',1) for item in (
    '01 Hà Nội|04 Cao Bằng|08 Tuyên Quang|11 Điện Biên|12 Lai Châu|14 Sơn La|15 Lào Cai|19 Thái Nguyên|20 Lạng Sơn|22 Quảng Ninh|24 Bắc Ninh|25 Phú Thọ|31 Hải Phòng|33 Hưng Yên|37 Ninh Bình|38 Thanh Hóa|40 Nghệ An|42 Hà Tĩnh|44 Quảng Trị|46 Huế|48 Đà Nẵng|51 Quảng Ngãi|52 Gia Lai|56 Khánh Hòa|66 Đắk Lắk|68 Lâm Đồng|75 Đồng Nai|79 TP Hồ Chí Minh|80 Tây Ninh|82 Đồng Tháp|86 Vĩnh Long|91 An Giang|92 Cần Thơ|96 Cà Mau'
).split('|'))
names = {'1566083':'TP Hồ Chí Minh','1568574':'Quy Nhơn','1581130':'Hà Nội','1581298':'Hải Phòng',
         '1583477':'Điện Biên Phủ','1583992':'Đà Nẵng','1580541':'Hội An','8531735':'Phú Quốc',
         '13494348':'Ninh Bình','8594709':'Bà Rịa'}
kinds = {'PPLC','PPLA','PPLA2','ISL','CAVE','BAY','LK','PK','PASS','PGDA','TEMPLE','TMPL','MKT',
         'MUS','MNMT','HSTS','LTHSE','PRK','RESN','AIRP','HLL','BCH','WTF','SHRN','MTS','TMB'}
rows = []
with ZipFile(sys.argv[1]) as z:
    for raw in z.open('VN.txt'):
        f=raw.decode('utf8').split('\t')
        code,region=f[7],f[10]
        if region not in regions: continue
        if code not in kinds and not (code=='PPL' and (int(f[14])>=5000 or f[2] in ('Phong Nha','Sa Pa','Moc Chau','Mai Chau'))): continue
        name=names.get(f[0], f[1].replace('Ð','Đ').replace('ð','đ')).strip()
        if not name or len(name)>80: continue
        rows.append((-int(f[14]),int(f[0]),name,regions[region],float(f[4]),float(f[5]),f[6]=='P'))
unique={}
for _,gid,name,region,lat,lon,populated in sorted(rows):
    unique.setdefault((name.casefold(),region),[gid,name,region,lat,lon]+([1] if populated else []))
target=Path('apps/web/src/lib/vnPlaces.json')
target.write_text('[\n'+',\n'.join(json.dumps(item,ensure_ascii=False,separators=(',',':')) for item in unique.values())+'\n]\n', encoding='utf8',newline='\n')
print(len(unique), 'GeoNames records')
