// A decorative sun over the hills, crossed by three hand-drawn cancellation
// lines. There is no check-in or verification implied by the mark.
export function DayPostmark(){
  return <svg className="tm-day-postmark" viewBox="0 0 124 72" fill="none" stroke="currentColor"
    strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <g transform="rotate(-10 85 36)">
      <circle cx="85" cy="36" r="33"/>
      <circle cx="85" cy="36" r="29" strokeDasharray="1 3.1"/>
      <circle cx="93" cy="25" r="5" stroke="none" fill="currentColor"/>
      <path d="M62 41 76 23l11 14 7-7 14 12M70 31l5-1 3 3 3-3M65 45q8-4 16 0t17 0l6-2M72 50q4-2 11 0t15 0M80 55h10"/>
    </g>
    {[0,5,10].map(offset=><path key={offset} transform={'translate(0 '+offset+')'}
      d="M3 31c11 3 15-8 28-4s18-5 30-2" opacity=".75"/>)}
  </svg>;
}
