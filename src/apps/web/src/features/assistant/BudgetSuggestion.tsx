import {useState} from 'react';
import './travelNotes.css';
import {useTranslate} from '@/lib/language';
import {budgetText} from './companionInput';
import {localDate} from '../journey';
import {weekendRange,type Period} from '../civilDates';
import {money} from '../expenseMoney';

type Choice='total'|'each';
type Props={pending:boolean;eventualPlace?:string;zone?:string;
  applyBudget?:(amount:string)=>void;applyPlan?:(city:string,period?:Period)=>void};

// Keep the input local. An estimate is not a ledger entry or a price.
export function BudgetSuggestion({pending,zone,applyBudget,applyPlan,eventualPlace}:Props){
  const t=useTranslate();
  const [text,setText]=useState('');
  const [choice,select]=useState<Choice>();
  const [used,mark]=useState(false);
  const budget=budgetText(text,choice);
  const period=budget?.weekend && zone?weekendRange(localDate(zone),0):undefined;
  const display=(day:string)=>day.split('-').reverse().join('/');
  return <details className="tm-companion-budget">
    <summary>
      <svg viewBox="0 0 34 26" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
        <path d="M6 18C8 12 10 6 16 8s-4 16 4 13q6-2 7-11" strokeDasharray="2 3"/>
        <circle cx="5" cy="21" r="2.5"/><path d="M23 6 32 2l-4 9-1-4Z" strokeLinejoin="round" fill="currentColor"/>
      </svg>
      {t(applyPlan?'Lên kế hoạch bằng một câu':'Tính ngân sách nhóm')}
    </summary>
    <div className="tm-stack">
      <label>{t('Số người và ngân sách')}
        <textarea rows={2} autoComplete="off" value={text} disabled={pending} maxLength={240}
          enterKeyHint="done" onKeyDown={event=>{
            if(event.key==='Enter' && !event.nativeEvent.isComposing){event.preventDefault();event.currentTarget.blur()}
          }}
          placeholder={t(applyPlan?'4 người, 1,5 triệu, Đà Lạt':'4 người, 1,5 triệu mỗi người')}
          onChange={e=>{setText(e.target.value);select(undefined);mark(false)}}/>
      </label>
      {!budget && text.trim() && <small role="status">{t('Nhập số người và số tiền, ví dụ 4 người, 800k mỗi người.')}</small>}
      {budget && <>
        <span>{budget.destination || eventualPlace} {budget.destination || eventualPlace?'· ':''}{budget.people} {t('người')}
          {period?' · '+display(period.start)+' – '+display(period.end):''}</span>
        {(!budget.mode || choice) && <div>
          <p>{money(budget.amount,'VND')} {t('là cho mỗi người hay cả nhóm?')}</p>
          <div className="tm-actions">
            {(['each','total'] as const).map(key=><button key={key} type="button" className="tm-chip"
              aria-pressed={choice===key} disabled={pending} onClick={()=>{select(key);mark(false)}}>
              {t(key==='each'?'Mỗi người':'Cả nhóm')}</button>)}
          </div>
        </div>}
        {budget.totalVND!==null && <>
          <strong role="status"><span>{t('Ngân sách nhóm')}</span> <b>{money(budget.totalVND,'VND')}</b></strong>
          <small>{t('Đây là mức bạn đặt. Chưa có giá cho từng hoạt động.')}</small>
          {budget.light && <small>{t('Để đi thong thả, hãy bắt đầu với hai điểm gần nhau trong một ngày.')}</small>}
          {applyPlan && budget.destination && <button type="button" className="tm-button" disabled={pending}
            onClick={()=>{applyPlan(budget.destination!,period);mark(true)}}>
            {t(period?'Điền điểm đến và ngày':'Điền điểm đến')}</button>}
          {applyBudget && <button type="button" className="tm-button" disabled={pending}
            onClick={()=>{applyBudget(String(budget.totalVND));mark(true)}}>{t('Điền số tiền')}</button>}
          {used && <small role="status">{t(applyPlan?'Đã điền vào bản nháp. Ngân sách chưa được chia sẻ.':'Đã điền số tiền. Kiểm tra trước khi lưu cho nhóm.')}</small>}
        </>}
      </>}
    </div>
  </details>;
}
