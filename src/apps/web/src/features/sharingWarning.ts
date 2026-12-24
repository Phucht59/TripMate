export function sharingWarning(text:string){
  const value=text.normalize('NFKC').toLowerCase();
  return /(?:\+?84|0)(?:[.\s()-]*\d){8,10}\b/u.test(value)
    || /(?:mã\s*(?:vé|phòng|đặt|chuyến|xác nhận)|booking|pnr|check[- ]?in code)\s*[:#-]?\s*[a-z0-9-]{3,}/u.test(value)
    || /(?:nhà (?:tôi|mình|riêng)|địa chỉ (?:nhà|riêng)|căn hộ|số nhà|ngõ|hẻm)\s*[:#-]?\s*\d/u.test(value);
}
