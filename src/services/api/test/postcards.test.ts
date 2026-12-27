import {describe,expect,it} from 'vitest';
import {cardDesign,postcardWrite} from '@tripmate/api-contract/journey';

const pose={x:.1,y:.62,rotation:8,scale:1.2};
const cover={layout:'travel',tone:0,version:1,variation:0,layers:[]};
const request={design:cover,operationId:'postcard123456789012',expected:'current',shared:false,placeId:'ha-long'};
const memory={kind:'memory',source:'post',id:'own-post',frame:'ink',...pose};

describe('Postcard payloads',()=>{
  it('accepts a legacy front, keeps linked memories private on either face, and never accepts a copied source',()=>{
    expect(postcardWrite.safeParse({...request,design:{...cover,layout:'print'}}).success).toBe(true);
    for(const key of ['design','inside']){
      const input={...request,[key]:{...cover,layers:[memory]}};
      expect(postcardWrite.safeParse(input).success).toBe(true);
      expect(postcardWrite.safeParse({...input,shared:true}).success).toBe(false);
      expect(postcardWrite.safeParse({...request,[key]:{...cover,layers:[{...memory,image:'raw'}]}}).success).toBe(false);
    }
    expect(postcardWrite.safeParse({...request,design:null,inside:cover}).success).toBe(false);
  });
  it('bounds the drawing budget per face across all layers, preserving dots and rejecting unfinished coordinate pairs',()=>{
    const drawing={kind:'drawing',color:'#123456',thickness:1,...pose};
    const valid=(...lines:number[][])=>cardDesign.safeParse({...cover,layers:lines.map(line=>({...drawing,lines:[line]}))}).success;
    expect(valid([1500,0],Array(3998).fill(0))).toBe(true);
    expect(valid([1500,0],Array(4000).fill(0))).toBe(false);
    expect(valid([1,2,3])).toBe(false);
    expect(valid([-1,4])).toBe(false);
  });
  it('requires bounded panning within a zoomed frame',()=>{
    const valid=(zoom:number,x:number,y:number)=>cardDesign.safeParse({...cover,layers:[{...memory,crop:{x,y,zoom}}]}).success;
    expect(valid(4,1,-1)).toBe(true);
    expect(valid(4.1,0,0)).toBe(false);
    expect(valid(1,0,1.1)).toBe(false);
    expect(valid(.99,0,0)).toBe(false);
  });
});
