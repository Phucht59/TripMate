import {expect,it} from 'vitest';
import {sharingWarning} from './sharingWarning';
it('flags common personal details while leaving a date and ordinary activity alone',()=>{
  for(const value of ['Nhà mình 12A','Đón ở hẻm 11','Gọi 090 123 4567','+84 912 345 678','Mã vé VN123','PNR: X7AS9K'])
    expect(sharingWarning(value)).toBe(true);
  for(const value of ['Đà Lạt 3 ngày','Hẹn lúc 12:30 ngày 12/03/2026','Vé vào bảo tàng'])expect(sharingWarning(value)).toBe(false);
});
