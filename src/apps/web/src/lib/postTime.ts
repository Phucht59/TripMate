// A feed uses the same locale for every timestamp. Keep a single pair of
// formatters, replacing it if the user changes language or local offset.
let clockCache: {locale:string;offset:number;full:Intl.DateTimeFormat;short:Intl.DateTimeFormat} | undefined;

function clocks(locale:string,offset:number){
  if(!clockCache || clockCache.locale!==locale || clockCache.offset!==offset){
    clockCache={locale,offset,
      full:new Intl.DateTimeFormat(locale,{dateStyle:'medium',timeStyle:'short'}),
      short:new Intl.DateTimeFormat(locale,{timeStyle:'short'})};
  }
  return clockCache;
}

export function postTime(createdAt: number, locale: string, now = Date.now(), exactToday = false) {
  const today = new Date(now);
  const formats = clocks(locale,today.getTimezoneOffset());
  const full = formats.full.format(createdAt);
  const minutes = Math.max(0, Math.floor((now-createdAt)/60_000));
  const en = locale.toLowerCase().startsWith('en');
  const date = new Date(createdAt);
  const previous = new Date(now);
  previous.setDate(previous.getDate()-1);
  let label = full;
  if (date.toDateString() === previous.toDateString()) {
    const clock = formats.short.format(date);
    label = (en ? 'Yesterday at ' : 'Hôm qua lúc ') + clock;
  } else if (createdAt >= now || date.toDateString() === today.toDateString()) {
    label = exactToday ? formats.short.format(date) : !minutes ? (en ? 'Just now' : 'Vừa xong')
      : minutes < 60 ? minutes + (en ? ' min ago' : ' phút trước')
      : Math.floor(minutes/60) + (en ? ' hr ago' : ' giờ trước');
  }
  return {label,full};
}
