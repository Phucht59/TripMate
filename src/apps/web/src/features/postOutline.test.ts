import {describe,expect,it} from 'vitest';
import {composeOutline,fieldBudget,outlines,sections,type Outline,type OutlineName} from './postOutlineModel';

describe('Travel post writing prompts',()=>{
  it('preserves existing writing and never publishes a prompt, example or blank heading',()=>{
    for(const language of ['vi','en'] as const)for(const name of Object.keys(outlines) as OutlineName[]){
      const outline={base:'Bài cũ\n  vẫn nguyên.',name,language,parts:['  ','']};
      expect(composeOutline(outline)).toBe(outline.base);
      outline.parts[1]='Gặp lại bạn cũ.';
      const [,second]=sections(outline);
      expect(composeOutline(outline)).toBe(outline.base+'\n\n'+second[0]+' · Gặp lại bạn cũ.');
      expect(composeOutline(outline)).not.toContain(second[1]);
    }
  });
  it('does not drop text when switching outlines, and reserves headings in the 4000-character budget',()=>{
    const model:Outline={base:'',name:'day',language:'vi',parts:['Gặp nhau ở chợ.','','Đón gió ở cầu.']};
    const first=composeOutline(model);
    expect(first).toBe('Buổi sáng · Gặp nhau ở chợ.\n\nBuổi tối · Đón gió ở cầu.');
    const next:Outline={...model,base:first,name:'contrast',parts:['Trời nắng']};
    next.parts[1]='a'.repeat(fieldBudget(next,1));
    expect(composeOutline(next)).toHaveLength(4000);
    expect(composeOutline(next).startsWith(first)).toBe(true);
    expect(fieldBudget({...model,base:'a'.repeat(4000)},0)).toBe(0);
  });
});
