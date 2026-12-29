// Preserve existing labels even when the user switches languages. Do not
// perform approximate matching on personal notes or remove accents.
const englishPackLabels: Record<string,string> = {
  'Giấy tờ tùy thân':'Identity documents','Sạc điện thoại':'Phone charger','Bình nước':'Water bottle',
  'Quần áo thay':'Change of clothes','Đồ vệ sinh cá nhân':'Toiletries','Túi đựng đồ giặt':'Laundry bag',
  'Đồ bơi':'Swimwear','Túi chống nước':'Dry bag','Giày đi bộ':'Walking shoes','Đèn pin':'Flashlight',
  'Thẻ đi lại':'Transit card','Áo mưa':'Raincoat','Áo ấm':'Warm jacket','Mũ che nắng':'Sun hat',
};
const normalize=(value:string)=>value.trim().toLowerCase().normalize('NFC').replace(/\s+/gu,' ');
const labels = new Map(Object.entries(englishPackLabels).map(([vi,en])=>[normalize(en),normalize(vi)]));
function key(label:string){
  const normalized=normalize(label);
  return labels.get(normalized)??normalized;
}
export function missingPackingItems(suggestions:string[],entries:readonly {kind:string;title:string}[]){
  const known=new Set(entries.filter(row=>row.kind==='pack').map(row=>key(row.title)));
  return suggestions.filter(title=>{
    const name=key(title);
    if(known.has(name))return false;
    known.add(name);
    return true;
  });
}
