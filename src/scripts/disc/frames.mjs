import {sampleIndices} from '../../services/api/src/disc/evidence.ts';

// Only for the approved offline corpus. Group keys were computed by pack()
// before splitting. Never load more files to select a different representative.
export function frames(groups,expand=false,preferSingleton=true){
  const anchors=sampleIndices(groups.length);
  if(groups.length<=5)return anchors;
  const selected=[],seen=new Set();
  function add(score){
    let best=-Infinity,index=-1;
    for(let i=0;i<groups.length;i++){
      if(seen.has(groups[i]))continue;
      const value=score(i);
      if(value>=best){best=value;index=i}
    }
    if(index>=0){selected.push(index);seen.add(groups[index])}
  }
  // Preserve the author's first frame, then prefer coverage of the far end.
  for(const center of [anchors[0],anchors[4],anchors[2],anchors[1],anchors[3]]){
    add(i=>-Math.abs(i-center));
  }
  if(expand){
    // Only a tie among unseen representatives is broken by the largest gap.
    // Rarity never contributes to the score, or to the initial five frames.
    const counts=new Map();
    for(const group of groups)counts.set(group,(counts.get(group)??0)+1);
    add(i=>Math.min(...selected.map(j=>Math.abs(i-j)))+
      (preferSingleton && counts.get(groups[i])===1?groups.length:0));
  }
  return selected.sort((a,b)=>a-b);
}
