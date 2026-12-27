export function foldLabel(label:string){
  return label.normalize('NFKD').replace(/\p{Mark}+/gu,'').toLowerCase()
    .replace(/đ/g,'d').replace(/ß/g,'ss').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
}
