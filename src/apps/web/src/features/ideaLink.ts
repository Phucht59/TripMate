import {ideaSourceQuery} from '@tripmate/api-contract/journey';

// A pasted link is a local identifier. Never request the pasted URL or
// forward search parameters, tracking tags, credentials or fragments.
export function parseIdeaLink(raw:string,currentOrigin:string){
  const input=raw.trim();
  if(!input || input.length>2048 || /[\\\s]/u.test(input))return null;
  try{
    const url=new URL(/^heytripmate\.me\//i.test(input)?'https://'+input:input);
    if(url.username||url.password||(url.origin!==currentOrigin && url.origin!=='https://heytripmate.me'))return null;
    const match=/^\/(posts|places)\/([^/]+)\/?$/.exec(url.pathname);
    if(!match)return null;
    const parsed=ideaSourceQuery.safeParse({kind:match[1]==='posts'?'post':'place',id:match[2]});
    return parsed.success?parsed.data:null;
  }catch{return null;}
}
