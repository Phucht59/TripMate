export const outlines={
  day:{
    vi:['Nhật ký một ngày',['Buổi sáng','Ngày mới bắt đầu ở đâu?'],['Buổi chiều','Bạn khám phá điều gì?'],['Buổi tối','Khoảnh khắc nào còn đọng lại?']],
    en:['Day journal',['Morning','Where did you start?'],['Afternoon','What did you discover?'],['Evening','What stayed with you?']],
  },
  weekend:{
    vi:['Cuối tuần',['Thứ Bảy','Đi đâu, di chuyển thế nào?'],['Chủ nhật','Ghé đâu trước lúc về?']],
    en:['Weekend ideas',['Saturday','Where would you go and how?'],['Sunday','One last stop on the way home?']],
  },
  cost:{
    vi:['Chi phí',['Đáng chi','Khoản nào xứng đáng nhất?'],['Tiết kiệm','Bạn sẽ bớt khoản nào lần sau?']],
    en:['Costs',['Worth it','What was worth paying for?'],['Savings','Where would you save next time?']],
  },
  contrast:{
    vi:['Trước và sau',['Trước khi đi','Bạn hình dung nơi này thế nào?'],['Sau khi về','Điều gì khiến bạn đổi ý?']],
    en:['Before and after',['Before the trip','What were you expecting?'],['After the trip','What surprised you?']],
  },
  question:{
    vi:['Hỏi đáp',['Dự định','Đi đâu, vào dịp nào?'],['Cần hỏi','Bạn đang phân vân điều gì?']],
    en:['Questions',['The plan','Where and when?'],['My question','What would you like help with?']],
  },
} as const;

export type OutlineName=keyof typeof outlines;
export type Outline={name:OutlineName;language:'vi'|'en';base:string;parts:string[]};

export function sections({name,language}:Outline){
  const [, ...rows]=outlines[name][language];
  return rows;
}

// A template is only an editing aid. A regular caption is the complete draft,
// including when saved locally, previewed, restored or posted with photos.
export function composeOutline(outline:Outline){
  const populated=sections(outline).flatMap(([label],i)=>{
    const text=outline.parts[i]??'';
    return text.trim()?[label+' · '+text]:[];
  });
  return [outline.base,...populated].filter(text=>text.length>0).join('\n\n');
}

export function fieldBudget(outline:Outline,index:number){
  const parts=outline.parts.slice();
  parts[index]='x';
  return Math.max(0,4001-composeOutline({...outline,parts}).length);
}
