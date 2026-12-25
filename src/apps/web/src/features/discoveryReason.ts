// Only translate the interface copy. Preserve the canonical destination name.
export function discoveryReason(reason:string,t:(text:string)=>string){
  const scene=reason.match(/^Ảnh tương tự · (.+?) ở (.+)$/u);
  if(scene)return t('Ảnh tương tự · {scene} ở {destination}').replace('{scene}',t(scene[1])).replace('{destination}',scene[2]);
  const parts=reason.split(' · ');
  if(parts.length!==2)return t(reason);
  const [label,value]=parts;
  if(label==='Cùng chủ đề')return t(label)+' · '+t(value);
  if(label==='Cùng điểm đến' || label==='Dưới 100 m giữa hai ghim')return t(label)+' · '+value;
  const distance=label.match(/^Khoảng (\d+(?:,\d+)? k?m) giữa hai ghim$/);
  if(distance){
    const template='Khoảng {amount} giữa hai ghim';
    const copy=t(template);
    return copy.replace('{amount}',copy===template?distance[1]:distance[1].replace(',','.'))+' · '+value;
  }
  return t(reason);
}
