import {useLayoutEffect,useRef,type ChangeEvent,type ComponentProps} from 'react';
import {abbreviatedVnd} from './assistant/companionInput';
import {useLanguage} from '@/lib/language';

const vndDigits = { vi: new Intl.NumberFormat('vi-VN'), en: new Intl.NumberFormat('en-US') };

type Props=Omit<ComponentProps<'input'>,'onChange'|'value'|'type'|'ref'> & {
  amount:string;
  currency:string;
  onChange:(value:string)=>void;
  error?:string;
  nativeDecimal?:boolean;
  allowUnits?:boolean;
  maxVnd?:number;
};

export function MoneyInput({amount,currency,onChange,error,nativeDecimal,allowUnits,maxVnd=1_000_000_000,...props}:Props){
  const language=useLanguage(state=>state.language);
  const separator = language === 'vi' ? '.' : ',';
  const input = useRef<HTMLInputElement>(null);
  const caret = useRef<number | null>(null);
  const vnd = currency === 'VND';
  useLayoutEffect(() => {
    const field = input.current;
    if (!vnd || !field || caret.current === null) return;
    let remaining = caret.current;
    let position = 0;
    while (position < field.value.length && remaining > 0) {
      if (field.value[position] !== separator) remaining--;
      position++;
    }
    field.setSelectionRange(position, position);
    caret.current = null;
  });
  function edit(event: ChangeEvent<HTMLInputElement>) {
    const field = event.currentTarget;
    if (!vnd) { onChange(field.value); return; }
    const shorthand=allowUnits?abbreviatedVnd(field.value,maxVnd):undefined;
    if(shorthand!==undefined){
      caret.current=String(shorthand).length;
      onChange(String(shorthand));
      return;
    }
    // A decimal separator must not silently turn 12,5 into 125 đồng.
    caret.current = field.value.slice(0, field.selectionStart ?? field.value.length).replace(/\D/g, '').length;
    const cleaned = field.value.replaceAll(separator, '').replace(/\s/g, '');
    const inputEvent = event.nativeEvent as InputEvent;
    // Only the separators already formatted by this field may move as the user edits digits.
    const formattedEdit = /^\d+$/.test(amount) && (inputEvent.inputType?.startsWith('delete') ||
      (inputEvent.inputType === 'insertText' && /^\d+$/.test(inputEvent.data ?? '')));
    const grouped = language === 'vi' ? /^\d{1,3}(?:\.\d{3})+$/ : /^\d{1,3}(?:,\d{3})+$/;
    const malformed = /[^0-9]/.test(cleaned) || (!formattedEdit && !grouped.test(field.value) &&
      !/^(?:\d*|\d{1,3}(?:\s\d{3})+)$/.test(field.value));
    // While entering a unit or a decimal prefix, preserve the native caret.
    if(malformed)caret.current=null;
    onChange(malformed ? field.value : cleaned.replace(/^0+(?=\d)/, ''));
  }
  useLayoutEffect(()=>{
    input.current?.setCustomValidity(error??'');
  },[error]);
  const displayed=vnd && /^\d+$/.test(amount) && Number(amount)<=maxVnd
    ? vndDigits[language].format(Number(amount)) : amount;
  const example=vnd && allowUnits?(language==='vi'?'50.000 / 50k':'50,000 / 50k'):undefined;
  return <input placeholder={example} {...props} ref={input} value={displayed} onChange={edit}
    {...(!vnd&&nativeDecimal?{type:'number',min:0,max:1000000000,step:'any'}:{type:'text'})}
    inputMode={vnd?'numeric':'decimal'}/>;
}
