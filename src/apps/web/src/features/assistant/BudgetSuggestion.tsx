import {useRef,useState} from 'react';
import {Check,Info,UsersRound} from 'lucide-react';
import './travelNotes.css';
import {useLanguage,useTranslate} from '@/lib/language';
import {budgetText} from './companionInput';
import {localDate} from '../journey';
import {weekendRange,type Period} from '../civilDates';
import {money} from '../expenseMoney';

type Choice='total'|'each';
type Props={pending:boolean;eventualPlace?:string;zone?:string;
  selectedBudget?:number;chooseBudget?:(amount?:number)=>void;
  applyBudget?:(amount:string)=>void;applyPlan?:(city:string,period?:Period)=>void};

// Keep the input local. An estimate is not a ledger entry or a price.
export function BudgetSuggestion({pending,zone,applyBudget,applyPlan,eventualPlace,selectedBudget,chooseBudget}:Props){
  const t=useTranslate();
  const [text,setText]=useState('');
  const [choice,select]=useState<Choice>();
  const [used,mark]=useState(false);
  const [visible,setVisible]=useState(!!applyPlan);
  const sheet=useRef<HTMLDetailsElement>(null);
  function finish(){
    mark(true);
    if(!sheet.current)return;
    setVisible(false);
    const toggle=sheet.current.querySelector('summary');
    toggle?.focus({preventScroll:true});
    requestAnimationFrame(()=>toggle?.scrollIntoView({block:'nearest'}));
  }
  const budget=budgetText(text,choice);
  const period=budget?.weekend && zone?weekendRange(localDate(zone),0):undefined;
  const destination=budget?.destination || eventualPlace;
  const en=useLanguage(s=>s.language==='en');
  const replacing=eventualPlace?.trim() && budget?.destination && eventualPlace.trim()!==budget.destination;
  const hint=!/[0-9]+ (?:người|đứa|people)/iu.test(text) ?
    (en?'How many travellers?':'Bạn đi mấy người?'):
    !/\d\s*(?:k|nghìn|ngàn|triệu|tr|million)/iu.test(text)?
      (en?'Add an amount, e.g. 800k.':'Thêm số tiền, ví dụ 800k.'):
      en?'Check the date range and destination. Try “4 people, 1.5 million, Da Lat”.':
        'Kiểm tra số tiền, nơi và số ngày. Ví dụ 4 người, 1,5 triệu, Đà Lạt.';
  const range=period && [period.start,period.end].map(day=>day.split('-').reverse());
  const dates=range && (range[0].slice(1).join()===range[1].slice(1).join()?
    range[0][0]+'–'+range[1].join('/'):range.map(day=>day.join('/')).join(' – '));
  return <details className="tm-companion-budget" open={visible} onToggle={e=>setVisible(e.currentTarget.open)} ref={sheet} data-applied={used || undefined}>
    <summary>
      {used && budget?.totalVND ? <span className="tm-ticket-fold">
        {applyPlan ? <span className="tm-estimate-label">
          {t('Tổng cho {n} người').replace('{n}', String(budget.people))}
          <small>{selectedBudget===budget.totalVND?t('Ngân sách nhóm'):t('Chưa lưu ngân sách')}</small>
        </span> : <span><Check size={16} aria-hidden/>{t('Chưa lưu cho nhóm')} · {budget.people} {t('người')}</span>}
        <b>{money(budget.totalVND,'VND')}</b>
        <span className="sr-only">{t(applyPlan?'Đã điền vào nháp':'Đã điền số tiền')}</span>
      </span> : <>
        <svg viewBox="0 0 34 26" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
          <path d="M6 18C8 12 10 6 16 8s-4 16 4 13q6-2 7-11" strokeDasharray="2 3"/>
          <circle cx="5" cy="21" r="2.5"/><path d="M23 6 32 2l-4 9-1-4Z" strokeLinejoin="round" fill="currentColor"/>
        </svg>
        {t(applyPlan?'Lên kế hoạch bằng một câu':'Tính ngân sách nhóm')}
      </>}
    </summary>
    <div className="tm-stack">
      <label>
        <textarea aria-label={t('Số người và ngân sách')} rows={2} autoComplete="off" value={text} disabled={pending} maxLength={240}
          enterKeyHint="done" onKeyDown={event=>{
            if(event.key==='Enter' && !event.nativeEvent.isComposing){event.preventDefault();event.currentTarget.blur()}
          }}
          placeholder={t(applyPlan?'4 người, 1,5 triệu, Đà Lạt':'4 người, 1,5 triệu mỗi người')}
          onChange={e=>{setText(e.target.value);select(undefined);chooseBudget?.();mark(false)}}/>
      </label>
      {!budget && text.trim() && <small role="status">{hint}</small>}
      {budget && <>
        {(!budget.mode || choice) && <div className="tm-budget-scope">
          <span>{money(budget.amount,'VND')}</span>
          <div className="tm-actions">
            {(['each','total'] as const).map(key=><button key={key} type="button" className="tm-chip"
              aria-pressed={choice===key} disabled={pending} onClick={()=>{select(key);chooseBudget?.();mark(false)}}>
              {t(key==='each'?'Mỗi người':'Cả nhóm')}</button>)}
          </div>
        </div>}
        {budget.totalVND!==null && <>
          <div className="tm-budget-ticket">
            {(destination || dates) && <div className="tm-ticket-place">
              {destination && <b>{destination}</b>}{dates && <span>{dates}</span>}
            </div>}
            <div className="tm-ticket-sum">
              <strong role="status"><span>{t(applyPlan?'Tổng dự tính':'Ngân sách nhóm')}</span><b>{money(budget.totalVND,'VND')}</b></strong>
              <span><UsersRound size={16} aria-hidden/>{budget.people} {t('người')}</span>
            </div>
            <details className="tm-ticket-info">
              <summary><Info size={16} aria-hidden/>{t('Cách tính')}</summary>
              {budget.mode==='each' && <p>{budget.people} × {money(budget.amount,'VND')}</p>}
              <p>{t('Chưa tính giá từng hoạt động.')}</p>
              {budget.light && <p>{t('Gợi ý đi nhẹ nhàng · 2 điểm gần nhau mỗi ngày.')}</p>}
            </details>
          </div>
          {applyPlan && chooseBudget && budget.totalVND>0 && budget.totalVND<=1_000_000_000 &&
            <label className="tm-check tm-budget-opt-in">
              <input type="checkbox" checked={selectedBudget===budget.totalVND} disabled={pending}
                onChange={e=>chooseBudget(e.target.checked?budget.totalVND??undefined:undefined)}/>
              {en?'Use '+money(budget.totalVND,'VND')+' as the group budget':'Dùng '+money(budget.totalVND,'VND')+' làm ngân sách nhóm'}
            </label>}
          <div className="tm-ticket-action">
            {applyPlan && budget.destination && <button type="button" className="tm-button" disabled={pending}
              onClick={()=>{applyPlan(budget.destination!,period);finish()}}>
              {replacing ? (en?'Change '+eventualPlace+' to '+destination:'Đổi từ '+eventualPlace+' sang '+destination)+
                (period?' · '+dates:'') : t(period?'Điền điểm đến và ngày':'Điền điểm đến')}</button>}
            {applyBudget && <button type="button" className="tm-button" disabled={pending}
              onClick={()=>{applyBudget(String(budget.totalVND));finish()}}>
              {t('Điền số tiền')}</button>}
          </div>
        </>}
      </>}
    </div>
  </details>;
}
