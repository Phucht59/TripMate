import {expect,it} from 'vitest';
import {guideSharingWarning,sharingWarning} from './sharingWarning';
it('flags common personal details while leaving a date and ordinary activity alone',()=>{
  for(const value of ['Nhà mình 12A','Đón ở hẻm 11','Gọi 090 123 4567','+84 912 345 678','Mã vé VN123','PNR: X7AS9K'])
    expect(sharingWarning(value)).toBe(true);
  for(const value of ['Đà Lạt 3 ngày','Hẹn lúc 12:30 ngày 12/03/2026','Vé vào bảo tàng'])expect(sharingWarning(value)).toBe(false);
});
it('catches multi-word booking labels and contact details in a guide without treating generic travel advice as a code',()=>{
  for(const text of ['Mã đặt chỗ QK45J3','mã đặt phòng: XV-990','Mã giữ chỗ #QX97','Reservation ID: 34815',
    'Confirmation code ABC123','Nhắn qua foo@example.org','Mã đặt vé ＡＢＣ９１','PNR HANOI'])
    expect(guideSharingWarning(text),text).toBe(true);
  for(const text of ['Đặt chỗ trước ở quầy','Mua vé ngày 12/03/2026','Đừng đăng mã đặt phòng.','Lấy vé lúc 06:30'])
    expect(guideSharingWarning(text),text).toBe(false);
});
