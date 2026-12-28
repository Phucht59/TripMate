type Bulletin={placeId:string;date:string;issuedAt:number;expiresAt:number;rainPercent:number};

function relevant(value:unknown,place:string,date:string,now:number):value is Bulletin{
  if(!value || typeof value!=='object')return false;
  const row=value as Partial<Bulletin>;
  return row.placeId===place && row.date===date &&
    typeof row.rainPercent==='number' && Number.isInteger(row.rainPercent) &&
    row.rainPercent>=0 && row.rainPercent<=100 &&
    typeof row.issuedAt==='number' && Number.isSafeInteger(row.issuedAt) && row.issuedAt>0 &&
    typeof row.expiresAt==='number' && Number.isSafeInteger(row.expiresAt) &&
    row.issuedAt<=now && row.issuedAt<row.expiresAt && row.expiresAt-row.issuedAt<=86400000;
}

export type WeatherReading={state:'missing'|'conflict'} | {state:'expired';issuedAt:number} |
  {state:'valid';issuedAt:number;rainPercent:number;expiresAt:number};
export function readOutlook(rows:unknown[],place:string,date:string,now:number):WeatherReading{
  const relevantRows=rows.filter((value):value is Bulletin=>relevant(value,place,date,now));
  const current=relevantRows.filter(row=>now<row.expiresAt);
  if(current.length>1)return {state:'conflict'};
  if(current.length===1){
    const {issuedAt,expiresAt,rainPercent}=current[0];
    return {state:'valid',issuedAt,expiresAt,rainPercent};
  }
  if(relevantRows.length)return {state:'expired',issuedAt:Math.max(...relevantRows.map(row=>row.issuedAt))};
  return {state:'missing'};
}
