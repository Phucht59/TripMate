// Wilson score interval with a two-sided 95% normal critical value.
export function wilson(n,d){
  if(!d)return {n,d,value:null,interval:null};
  const p=n/d,z=1.96,t=1+z*z/d,center=(p+z*z/(2*d))/t,half=z*Math.sqrt(p*(1-p)/d+z*z/(4*d*d))/t;
  return {n,d,value:p,interval:[Math.max(0,center-half),Math.min(1,center+half)]};
}
