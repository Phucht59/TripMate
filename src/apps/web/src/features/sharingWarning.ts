export function sharingWarning(text:string){
  const value=text.normalize('NFKC').toLowerCase();
  return /(?:\+?84|0)(?:[.\s()-]*\d){8,10}\b/u.test(value)
    || /(?:mã\s*(?:vé|phòng|đặt|chuyến|xác nhận)|booking|pnr|check[- ]?in code)\s*[:#-]?\s*[a-z0-9-]{3,}/u.test(value)
    || /(?:nhà (?:tôi|mình|riêng)|địa chỉ (?:nhà|riêng)|căn hộ|số nhà|ngõ|hẻm)\s*[:#-]?\s*\d/u.test(value);
}

// Scan only the text about to be published. Never request a booking or
// private note to detect a code. Keep the result local and boolean.
export function guideSharingWarning(text:string){
  const value=text.normalize('NFKC').toLowerCase();
  return sharingWarning(value)
    || /(?:mã\s*(?:đặt\s*(?:chỗ|phòng|vé|bàn|xe)|giữ\s*chỗ)|booking\s*(?:id|code|number)|reservation\s*(?:id|code|number)|confirmation\s*(?:code|number))\s*[:#-]?\s*[a-z0-9-]{3,}/u.test(value)
    || /[\p{L}\d._+-]+@[\p{L}\d.-]+\.[\p{L}]{2,}/u.test(value);
}
