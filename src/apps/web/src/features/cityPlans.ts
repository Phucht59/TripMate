// Suggested times are planning defaults. Every stop links to a public venue,
// never to the parent of an editorial note. Keep old keys for shared links.
export type Stop=[day:number,time:string,minutes:number,title:string,placeId?:string];
type Circuit={key:string;city:string;name:string;mode?:'rain'|'family'|'coast';days:Stop[][]};
export const circuits:Circuit[]=[
  {key:"danang",city:"Đà Nẵng",name:"Từ bán đảo ra phố biển",days:[
    [[1,"08:00",90,"Bán đảo Sơn Trà","son-tra"],[1,"16:00",90,"Cầu Rồng","vn-cau-rong"]],
    [[2,"08:00",90,"Ngũ Hành Sơn","vn-ngu-hanh-son"],[2,"16:30",90,"Bãi biển Mỹ Khê","vn-bai-bien-my-khe"]],
    [[3,"09:00",90,"Bảo tàng Điêu khắc Chăm","vn-bao-tang-dieu-khac-cham"],[3,"11:30",45,"Chợ Hàn","vn-cho-han"]]]},
  {key:"dalat",city:"Đà Lạt",name:"Một buổi sáng quanh hồ",days:[
    [[1,"07:00",75,"Hồ Xuân Hương","da-lat"],[1,"08:45",45,"Bánh căn Tăng Bạt Hổ","vn-banh-can-tang-bat-ho"],[1,"10:00",45,"Thủy Tạ","vn-thuy-ta"]],
    [[2,"09:00",90,"Vườn hoa thành phố Đà Lạt","vn-vuon-hoa-thanh-pho-da-lat"],[2,"15:00",90,"Quảng trường Lâm Viên","vn-quang-truong-lam-vien"]],
    [[3,"09:00",45,"Cà phê Tùng","vn-ca-phe-tung"],[3,"15:00",45,"Chợ Đà Lạt","vn-cho-da-lat"]]]},
  {key:"hue",city:"Huế",name:"Từ Đại Nội ra sông Hương",days:[
    [[1,"08:00",45,"Bún bò Quán Cẩm","vn-bun-bo-quan-cam"],[1,"10:00",75,"Đại Nội Huế","dai-noi"],[1,"15:30",75,"Cầu Trường Tiền","vn-cau-truong-tien"]],
    [[2,"09:00",90,"Lăng Tự Đức","vn-lang-tu-duc"],[2,"15:00",90,"Chùa Thiên Mụ","thien-mu"]],
    [[3,"09:00",90,"Bảo tàng Cổ vật Cung đình Huế","vn-bao-tang-co-vat-cung-dinh-hue"],[3,"15:00",45,"Chợ Đông Ba","vn-cho-dong-ba"]]]},
  {key:"sapa",city:"Sa Pa",name:"Từ Cát Cát về thị trấn",days:[
    [[1,"09:00",90,"Bản Cát Cát","vn-ban-cat-cat"],[1,"15:00",45,"Cộng Cà Phê Sa Pa","vn-cong-ca-phe-sa-pa"]],
    [[2,"09:00",90,"Bảo tàng Sa Pa","vn-bao-tang-sa-pa"],[2,"15:00",90,"Núi Hàm Rồng","vn-nui-ham-rong"]]]},
  {key:"hanoi",city:"Hà Nội",name:"Bữa sáng phố cổ và hồ Gươm",days:[
    [[1,"08:00",45,"Phở 10 Lý Quốc Sư","vn-pho-10-ly-quoc-su"],[1,"10:00",75,"Hồ Hoàn Kiếm","vn-ho-hoan-kiem"],[1,"15:30",75,"Đền Ngọc Sơn","vn-den-ngoc-son"]],
    [[2,"09:00",90,"Văn Miếu – Quốc Tử Giám","vn-van-mieu-quoc-tu-giam"],[2,"15:00",90,"Bảo tàng Mỹ thuật Việt Nam","vn-bao-tang-my-thuat-viet-nam"]],
    [[3,"09:00",90,"Bảo tàng Dân tộc học Việt Nam","vn-bao-tang-dan-toc-hoc-viet-nam"],[3,"15:00",90,"Hồ Tây","vn-ho-tay"]]]},
  {key:"nhatrang",city:"Nha Trang",name:"Từ Tháp Bà về phía biển",days:[
    [[1,"09:00",90,"Tháp Bà Ponagar","vn-thap-ba-ponagar"],[1,"15:00",90,"Hòn Chồng","vn-hon-chong"]],
    [[2,"09:00",90,"Bảo tàng Hải dương học","vn-bao-tang-hai-duong-hoc"],[2,"15:00",90,"Bãi biển Nha Trang","vn-bai-bien-nha-trang"]],
    [[3,"09:00",90,"Chùa Long Sơn","vn-chua-long-son"],[3,"15:00",90,"Nhà thờ Núi","vn-nha-tho-nui"]]]},
  {key:"hoian",city:"Hội An",name:"Một vòng phố Hội",days:[
    [[1,"08:00",75,"Bảo tàng Gốm sứ Mậu dịch","vn-bao-tang-gom-su-mau-dich"],[1,"10:00",45,"Bánh mì Phượng","vn-banh-mi-phuong"],[1,"15:30",75,"Hội quán Phúc Kiến","vn-hoi-quan-phuc-kien"]],
    [[2,"09:00",90,"Bảo tàng Văn hóa Dân gian","vn-bao-tang-van-hoa-dan-gian"],[2,"15:00",90,"Bãi biển An Bàng","vn-bai-bien-an-bang"]]]},
  {key:"vungtau",city:"Vũng Tàu",name:"Hai bờ biển Vũng Tàu",days:[
    [[1,"09:00",90,"Bạch Dinh","vn-bach-dinh"],[1,"15:00",90,"Bãi Trước","vn-bai-truoc"]],
    [[2,"09:00",90,"Hải đăng Vũng Tàu","vn-hai-dang-vung-tau"],[2,"15:00",90,"Bãi Sau","vn-bai-sau"]]]},
  {key:"phuquoc",city:"Phú Quốc",name:"Dọc bờ tây đảo Ngọc",days:[
    [[1,"08:00",45,"Chợ Dương Đông","vn-cho-duong-dong"],[1,"10:00",75,"Dinh Cậu","vn-dinh-cau"],[1,"15:30",75,"Bãi Trường","vn-bai-truong"]],
    [[2,"09:00",90,"Suối Tranh","vn-suoi-tranh"],[2,"15:00",90,"Bãi Ông Lang","vn-bai-ong-lang"]]]},
  {key:"ninhbinh",city:"Ninh Bình",name:"Giữa núi đá và sông",days:[
    [[1,"09:00",90,"Cố đô Hoa Lư","vn-co-do-hoa-lu"],[1,"15:00",90,"Tràng An","vn-trang-an"]],
    [[2,"09:00",90,"Chùa Bích Động","vn-chua-bich-dong"],[2,"15:00",90,"Tam Cốc","vn-tam-coc"]]]},
  {key:"saigon",city:"TP. Hồ Chí Minh",name:"Dạo trung tâm thành phố",days:[
    [[1,"08:00",75,"Bảo tàng Chứng tích Chiến tranh","vn-bao-tang-chung-tich-chien-tranh"],[1,"10:00",75,"Nhà hát Thành phố","vn-nha-hat-thanh-pho"],[1,"15:30",75,"Phố đi bộ Nguyễn Huệ","vn-pho-di-bo-nguyen-hue"]],
    [[2,"09:00",90,"Bảo tàng Lịch sử TP. Hồ Chí Minh","vn-bao-tang-lich-su-tp-ho-chi-minh"],[2,"15:00",90,"Chùa Ngọc Hoàng","vn-chua-ngoc-hoang"]]]},
  {key:"quynhon",city:"Quy Nhơn",name:"Từ Tháp Đôi ra Bãi Xép",days:[
    [[1,"09:00",90,"Tháp Đôi","vn-thap-doi"],[1,"15:00",90,"Chùa Long Khánh","vn-chua-long-khanh"]],
    [[2,"09:00",90,"Bảo tàng Bình Định","vn-bao-tang-binh-dinh"],[2,"15:00",90,"Bãi Xép","vn-bai-xep"]]]},
  {key:"muine",city:"Mũi Né",name:"Đồi cát và làng chài",days:[
    [[1,"09:00",90,"Đồi Cát Đỏ","vn-doi-cat-do"],[1,"15:00",90,"Làng chài Mũi Né","vn-lang-chai-mui-ne"]],
    [[2,"09:00",45,"Chợ Mũi Né","vn-cho-mui-ne"],[2,"15:00",90,"Suối Tiên","vn-suoi-tien"]]]},
  {key:"cantho",city:"Cần Thơ",name:"Quanh bến Ninh Kiều",days:[
    [[1,"08:00",75,"Chùa Ông","vn-chua-ong"],[1,"10:00",75,"Chùa Munirensay","vn-chua-munirensay"],[1,"15:30",75,"Bến Ninh Kiều","vn-ben-ninh-kieu"]]]},
  {key:"hagiang",city:"Hà Giang",name:"Đồng Văn và Lũng Cú",days:[
    [[1,"09:00",90,"Phố cổ Đồng Văn","vn-pho-co-dong-van"]],
    [[2,"09:00",90,"Cột cờ Lũng Cú","vn-cot-co-lung-cu"]]]},
  {key:"rain-danang",city:"Đà Nẵng",name:"Trú mưa bên sông Hàn",mode:"rain",days:[
    [[1,"09:00",90,"Bảo tàng Điêu khắc Chăm","vn-bao-tang-dieu-khac-cham"],[1,"15:00",45,"Chợ Hàn","vn-cho-han"]]]},
  {key:"rain",city:"Hội An",name:"Một buổi trong nhà ở phố cổ",mode:"rain",days:[
    [[1,"09:00",90,"Bảo tàng Gốm sứ Mậu dịch","vn-bao-tang-gom-su-mau-dich"],[1,"15:00",90,"Bảo tàng Văn hóa Dân gian","vn-bao-tang-van-hoa-dan-gian"]]]},
  {key:"rain-hanoi",city:"Hà Nội",name:"Một ngày trong bảo tàng",mode:"rain",days:[
    [[1,"09:00",90,"Bảo tàng Mỹ thuật Việt Nam","vn-bao-tang-my-thuat-viet-nam"],[1,"15:00",90,"Bảo tàng Phụ nữ Việt Nam","vn-bao-tang-phu-nu-viet-nam"]]]},
  {key:"rain-saigon",city:"TP. Hồ Chí Minh",name:"Hai bảo tàng ở trung tâm",mode:"rain",days:[
    [[1,"09:00",90,"Bảo tàng Chứng tích Chiến tranh","vn-bao-tang-chung-tich-chien-tranh"],[1,"15:00",90,"Bảo tàng Lịch sử TP. Hồ Chí Minh","vn-bao-tang-lich-su-tp-ho-chi-minh"]]]},
  {key:"rain-nhatrang",city:"Nha Trang",name:"Biển trong nhà và câu chuyện Yersin",mode:"rain",days:[
    [[1,"09:00",90,"Bảo tàng Hải dương học","vn-bao-tang-hai-duong-hoc"],[1,"15:00",90,"Bảo tàng Alexandre Yersin","vn-bao-tang-alexandre-yersin"]]]},
  {key:"kids-dalat",city:"Đà Lạt",name:"Đà Lạt theo nhịp của bé",mode:"family",days:[
    [[1,"09:00",90,"Vườn hoa thành phố Đà Lạt","vn-vuon-hoa-thanh-pho-da-lat"],[1,"15:00",90,"Quảng trường Lâm Viên","vn-quang-truong-lam-vien"]]]},
  {key:"kids-hanoi",city:"Hà Nội",name:"Gia đình khám phá Hà Nội",mode:"family",days:[
    [[1,"09:00",90,"Bảo tàng Dân tộc học Việt Nam","vn-bao-tang-dan-toc-hoc-viet-nam"],[1,"15:00",90,"Công viên Lý Thái Tổ","vn-cong-vien-ly-thai-to"]]]},
  {key:"coast",city:"Vũng Tàu",name:"Từ TP. Hồ Chí Minh đi Vũng Tàu",mode:"coast",days:[
    [[1,"08:00",75,"Bãi Trước","vn-bai-truoc"],[1,"10:00",75,"Công viên Bãi Trước","vn-cong-vien-bai-truoc"],[1,"15:30",75,"Bãi Sau","vn-bai-sau"]]]},
];
