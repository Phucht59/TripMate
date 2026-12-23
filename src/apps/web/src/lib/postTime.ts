export function postTime(createdAt: number, locale: string, now = Date.now()) {
  const full = new Intl.DateTimeFormat(locale, {dateStyle:'medium', timeStyle:'short'}).format(createdAt);
  const minutes = Math.max(0, Math.floor((now-createdAt)/60_000));
  const en = locale.toLowerCase().startsWith('en');
  const date = new Date(createdAt);
  const previous = new Date(now);
  previous.setDate(previous.getDate()-1);
  let label = full;
  if (date.toDateString() === previous.toDateString()) {
    const clock = new Intl.DateTimeFormat(locale,{timeStyle:'short'}).format(date);
    label = (en ? 'Yesterday at ' : 'Hôm qua lúc ') + clock;
  } else if (createdAt >= now || date.toDateString() === new Date(now).toDateString()) {
    label = !minutes ? (en ? 'Just now' : 'Vừa xong')
      : minutes < 60 ? minutes + (en ? ' min ago' : ' phút trước')
      : Math.floor(minutes/60) + (en ? ' hr ago' : ' giờ trước');
  }
  return {label,full};
}
