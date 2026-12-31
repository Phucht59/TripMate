import {useState} from 'react'
import {Link} from 'react-router-dom'
import {ArrowRight, X} from 'lucide-react'
import {useAskOnly} from './assistant/useAskOnly'
import type {nextTripForToday} from './nextTripForToday'

type Props = {
  actor:string
  today:string
  locale:string
  trip:NonNullable<ReturnType<typeof nextTripForToday>>
}

// Only the dismissal date survives a reload of this tab. The link and title
// always come from the currently authorized trip list.
export function NextTripNotice({actor,today,locale,trip}:Props){
  const key='tripmate:today:skip:'+actor
  const [hidden,hide]=useState(()=>{
    try{return sessionStorage.getItem(key)===today}catch{return false}
  })
  const quiet=useAskOnly()
  if(quiet || hidden)return null
  const en=locale==='en-GB'
  const action=trip.live?(en?'In progress':'Đang đi'):(en?'Upcoming':'Sắp đi')
  return <div className="tm-today-upcoming">
    <Link className="tm-today-next-trip" to={trip.path} state={{tripOrigin:'today'}}>
      <time dateTime={trip.day}>
        <small>{new Intl.DateTimeFormat(locale,{timeZone:'UTC',month:'short'}).format(new Date(trip.day))}</small>
        <b>{trip.day.slice(-2)}</b>
      </time>
      <span>
        <small>{action} · {en?'View itinerary':'Xem lịch trình'}</small>
        <strong><bdi>{trip.title}</bdi></strong>
      </span>
      <ArrowRight size={18} aria-hidden/>
    </Link>
    <button className="tm-icon-button" type="button" aria-label={en?'Hide this suggestion today':'Ẩn gợi ý hôm nay'}
      onClick={event=>{
        const picker=event.currentTarget.closest('.tm-day-home')?.querySelector<HTMLElement>('.tm-today-header summary')
        try{sessionStorage.setItem(key,today)}catch{/* The current visit still honours dismissal. */}
        hide(true)
        picker?.focus({preventScroll:true})
      }}>
      <X size={17} aria-hidden/>
    </button>
  </div>
}
