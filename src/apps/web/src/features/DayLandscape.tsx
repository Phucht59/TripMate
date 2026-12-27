import {useId} from 'react';

// A small landscape for the selected day. The palette follows the first
// scheduled stop in local trip time, not the browser clock or a forecast.
export function DayLandscape({first}:{first?:string}){
  const id=useId();
  const hour=Number(first?.slice(0,2)??12);
  const night=hour>=19 || hour<5;
  const light=night?'stars':hour<10?'dawn':hour>=16?'sunset':'noon';
  const sway=light==='dawn'?0:light==='noon'?18:light==='sunset'?-9:6;
  return <div className="tm-day-landscape" aria-hidden="true" data-light={light}>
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
      <path fill="var(--horizon-far)" d="M0 66 122 25l18 17 38-3 44 34 27 8 15-6 29 14 32-13 12 1 27-15 26-3v55H0Z"/>
      <path fill="var(--horizon-mid)" d="M0 45c72-16 119 2 175 26 33 14 55 1 77 16l42 11c39 0 51-18 96-25v40H0Z"/>
      <path fill={`url(#${id}lake)`} d="M0 98h390v43H0z"/>
      <path d="M287 101h34m-6 3h-22m13 3h8m-28 2h20m-12 4h19m-34 1h9m10 4h12m-35 5h27" stroke="#ffefc7" opacity=".84" strokeWidth="1.5" strokeLinecap="round"/>
      <path fill="var(--horizon-near)" d="M0 31c86 14 148 30 181 49 32 18 70 9 94 23H0Zm390 48-15 1c-20 4-25 15-55 18h70Z"/>
      <g fill="var(--horizon-forest)">
        <path d="M0 77c130-12 151 27 219 37l46 13c-27-4-47-2-68-2l75 15H0Zm390 14c-27 21-39 21-61 28l32 1-45 11-36 9h110Z"/>
        <use href={'#'+id+'fir'} transform="translate(390 41) scale(3.1)"/>
        <use href={'#'+id+'fir'} transform="translate(375 66) scale(2.2)"/>
        <use href={'#'+id+'fir'} transform="translate(360 85) scale(1.4)"/>
        <use href={'#'+id+'fir'} transform="translate(353 95)"/>
        <use href={'#'+id+'fir'} transform="translate(193 67) scale(2)"/>
        <use href={'#'+id+'fir'} transform="translate(207 88) scale(1.4)"/>
        <use href={'#'+id+'fir'} transform="translate(220 96)"/>
        <use href={'#'+id+'fir'} transform="translate(227 106) scale(.6)"/>
        <path d="m293 118 7 4h19l6-4z"/>
      </g>
      <path d="M311 99v18h-12z" fill="#fffcf3"/>
      <path d="m313 102 8 15h-8z" fill="#db623b"/>
    </svg>
  </div>;
}
