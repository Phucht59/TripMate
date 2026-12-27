import {useId} from 'react';
import {dayInk,dayScene,type CoverInk,type DayScene} from './dayCover';

function Waterfront({scene,shift}:{scene:DayScene;shift:number}){
  if(scene==='island')return <>
    <path fill="var(--horizon-far)" d="M0 51q124-21 173 5 28 20 64 12 24-5 39 32H0ZM329 100q28-25 61-18v18Z"/>
    <path fill="var(--horizon-mid)" d="M0 58q113-29 177 4t94 38H0Z"/>
    <path fill="var(--horizon-near)" d="M0 82q125-22 222 18H0Z"/>
  </>;
  if(scene==='port')return <>
    <path fill="var(--horizon-far)" d="M0 77h215l20-35 13-5 8 3 6 19 3-1 7 4 13 38H0ZM313 99l11-13 7-28 11-12 6 1 17 27 25-3v29Z"/>
    <path fill="var(--horizon-mid)" d="M0 69h217l7-4 8 1 14 21 3-7 5-2 7 3 12 19H0ZM294 100l6-5 8-1 15-23 5 2 6 11 5 1 9-9 6 5 36-1v20Z"/>
    <path fill="var(--horizon-near)" d="M0 49h183l10-28 12-3 16 9 4 18 9 18-1 7 22 30H0ZM347 100l7-23 6-3 11-31 19-9v66Z"/>
    <path fill="var(--horizon-light)" opacity=".34" d="m204 18 11 39 1-16 8 26 4-10-7-30Zm173 24-5 31-3-9-6 13 7-29z"/>
  </>;
  if(scene==='oldTown' || scene==='city'){
    const old=scene==='oldTown';
    return <>
      <path fill="var(--horizon-far)" d="M0 49h151l28-7 24 16 29-7 25 10 26 22 33 0 33-24 21-2 21-12v55H0Z"/>
      {Array.from({length:old?10:18},(_,i)=>{
        const x=old?143+26*i:154+14*i;
        const height=(old?14:17)+(i*31+shift*7)%((x>269 && x<324)?12:old?17:47);
        return <g key={i} transform={'translate('+x+' '+(100-height)+')'}>
          <rect width={old?27:15} height={height} fill={i%3?'var(--horizon-mid)':'var(--horizon-near)'}/>
          {old ? <path d="M-2 0Q1 0 6-8h14q6 8 9 8Z" fill="var(--horizon-forest)"/> :
            i%3===1 && <path d="M2 0v-4h3v-9h1v9h4v4" fill="var(--horizon-near)"/>}
          <path d={old?'M3 4h4v6H3zm8 0h4v6h-4zm8 0h4v6h-4z':'M2 4h3v2H2zm7 0h3v2H9zm0 6h3v2H9z'} fill="var(--horizon-light)"/>
        </g>;
      })}
      {old ? <g transform={'translate('+(222+shift)+' 68)'} fill="var(--horizon-forest)">
        <path d="M-20 26V12h40v14Zm2-18V2h36v6Zm4-12v-6h28v6Zm2-10v-6h24v6Z"/>
        <path d="M-34 12q9 0 16-6h36q8 6 16 6Zm4-10q9 0 16-8h28q7 8 16 8Zm4-12q9-2 14-6h24q6 4 14 6Zm3-9q13-2 23-11 10 9 23 11Z"/>
        <path d="M-13 19h26v5h-26zm3-10h20v3h-20Z" fill="var(--horizon-light)"/>
      </g> : <path d="M227 98 231 44h1V23h2v12h4v9h3v9h4v45ZM336 98V41h13l-4 12v45Z" fill="var(--horizon-near)"/>}
    </>;
  }
  return <>
    <path fill="var(--horizon-far)" d="M0 66 122 25l18 17 38-3 44 34 27 8 15-6 29 14 32-13 12 1 27-15 26-3v55H0Z"/>
    <path fill="var(--horizon-mid)" d="M0 45c72-16 119 2 175 26 33 14 55 1 77 16l42 11c39 0 51-18 96-25v40H0Z"/>
  </>;
}

// A small landscape for the selected day. The palette follows the first
// scheduled stop in local trip time, not the browser clock or a forecast.
export function DayLandscape({first,destination,day,ink}:{first?:string;destination:string;day:number;ink:CoverInk}){
  const id=useId();
  const light=dayInk(ink,first);
  const scene=dayScene(destination);
  const night=light==='stars';
  const variation=Array.from(destination).reduce((key,c)=>(key*37+c.charCodeAt(0))%29,day+1);
  const sway=(light==='dawn'?0:light==='noon'?10:light==='sunset'?-9:6)-variation*.7;
  return <div className="tm-day-landscape" aria-hidden="true" data-light={light} data-scene={scene}>
    <svg viewBox="0 0 390 140" fill="none" preserveAspectRatio="xMaxYMid slice">
      <defs>
        <linearGradient id={id+'sky'} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="var(--horizon-sky)"/>
          <stop offset=".63" stopColor="var(--horizon-light)"/>
          <stop offset="1" stopColor="var(--horizon-lake)"/>
        </linearGradient>
        <linearGradient id={id+'lake'} x1=".5" y1="0" x2=".5" y2="1">
          <stop stopColor="var(--horizon-light)"/>
          <stop offset="1" stopColor="var(--horizon-lake)"/>
        </linearGradient>
        <path id={id+'fir'} d="M0 0l-2 6 1.3-.3-3 5 2-.3-3 5 2-.3-3 5 5-.4V23H1v-3.4l5 .4-3-5 2 .4-3-5 2 .3-3-5 1 .3Z"/>
      </defs>
      <path fill={`url(#${id}sky)`} d="M0 0h390v140H0z"/>
      <g transform={`translate(${sway} 0)`}>
        <circle cx="302" cy="66" r="49" fill="#fff5cd" opacity=".09"/>
        <circle cx="302" cy="66" r="35" fill="#fff5cd" opacity=".18"/>
        <circle cx="302" cy="66" r="23" fill="#fff8d9"/>
        {night&&<circle cx="295" cy="60" r="21" fill="var(--horizon-sky)"/>}
      </g>
      <g stroke="#fffae6" strokeLinecap="round" strokeWidth="1.4" opacity=".7">
        <path d="M173 37h50m12 0h17m-33 6h23M326 59h33m-17 5h41M198 62h41m6 0h12"/>
      </g>
      {night ? <path d="M230 21l1 4 4 1-4 1-1 4-1-4-4-1 4-1zm38 12 1 3 3 1-3 1-1 3-1-3-3-1 3-1zm58 14 1 3 3 1-3 1-1 3-1-3-3-1 3-1z" fill="white"/>:
        <path d="M225 58q6-1 8 3 1-5 6-7m9-2q4 0 6 2 1-3 5-4m-19 16q3-1 6 2 1-4 4-4" fill="none" stroke="var(--horizon-forest)" strokeWidth="1.3" strokeLinecap="round"/>}
      <Waterfront scene={scene} shift={variation}/>
      <path fill={`url(#${id}lake)`} d="M0 98h390v43H0z"/>
      <path transform={'translate('+sway+' 0)'} d="M287 101h34m-6 3h-22m13 3h8m-28 2h20m-12 4h19m-34 1h9m10 4h12m-35 5h27" stroke="#ffefc7" opacity=".84" strokeWidth="1.5" strokeLinecap="round"/>
      {scene==='lake' && <path fill="var(--horizon-near)" d="M0 31c86 14 148 30 181 49 32 18 70 9 94 23H0Zm390 48-15 1c-20 4-25 15-55 18h70Z"/>}
      <g fill="var(--horizon-forest)">
        <path d="M0 77c130-12 151 27 219 37l46 13c-27-4-47-2-68-2l75 15H0Zm390 14c-27 21-39 21-61 28l32 1-45 11-36 9h110Z"/>
        {scene==='lake' && <>
        <use href={'#'+id+'fir'} transform="translate(390 41) scale(3.1)"/>
        <use href={'#'+id+'fir'} transform="translate(375 66) scale(2.2)"/>
        <use href={'#'+id+'fir'} transform="translate(360 85) scale(1.4)"/>
        <use href={'#'+id+'fir'} transform="translate(353 95)"/>
        <use href={'#'+id+'fir'} transform="translate(193 67) scale(2)"/>
        <use href={'#'+id+'fir'} transform="translate(207 88) scale(1.4)"/>
        <use href={'#'+id+'fir'} transform="translate(220 96)"/>
        <use href={'#'+id+'fir'} transform="translate(227 106) scale(.6)"/>
        </>}
        {scene==='island' && <g>
          <path d="M386 112q-24-49-57-59 28 5 47 27l-6-28c7 9 5 32 20 48Z"/>
          <path d="M337 56q-30-6-36 24 20-20 37-22-18 11-9 29 1-18 12-26 5 22 24 23-16-13-18-24 17 6 36-4-22 2-34-4 12-16 34-12-28-17-40 8-6-18-35-16 16 6 27 20-24-11-36 1 19-2 38 3Z"/>
        </g>}
        {scene==='oldTown' && <g>
          <path d="M390 43q-53 31-146 0" fill="none" stroke="currentColor" strokeWidth=".8"/>
          {[258,277,298,319,339,358,378].map((x,i)=><g key={x} transform={'translate('+x+' '+(56-Math.pow(i-3,2)*.84)+')'}>
            <path d="M-2 0h4v4h-4zm1 11h2v6h-2z"/>
            <ellipse cy="7" rx="3.9" ry="5" fill={i%2?'#fff3ba':'#ff9551'}/>
          </g>)}
        </g>}
      </g>
      <g transform={'translate('+(-variation*1.7)+' 0)'}>
        <path d="m293 118 7 4h19l6-4z" fill="var(--horizon-forest)"/>
        {scene==='oldTown' || scene==='city' ?
          <path d="M302 117v-6h16v6zm-2-8 4-4h12l4 4Z" fill="#fff3c2"/> :
          <><path d="M311 99v18h-12z" fill="#fffcf3"/><path d="m313 102 8 15h-8z" fill="#db623b"/></>}
      </g>
    </svg>
  </div>;
}
