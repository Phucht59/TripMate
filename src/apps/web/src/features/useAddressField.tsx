import { useId, type ComponentProps } from 'react';
import { useTranslate } from '@/lib/language';

export function addressValue(query: string) {
  const address = query.trim().replace(/\s+/g, ' ').normalize('NFC');
  const excess = Math.max(0, address.length - 120);
  return { label: excess ? '' : address, excess };
}

export function useAddressField(query: string, change: (value: string) => void) {
  const t = useTranslate();
  const warning = useId();
  const { label, excess } = addressValue(query);
  const input: ComponentProps<'input'> = {
    value: query,
    'aria-invalid': excess ? true : undefined,
    'aria-describedby': excess ? warning : undefined,
    onChange: event => change(event.target.value),
    onPaste(event) {
      // A single-line input strips line breaks, joining adjacent words.
      const text = event.clipboardData.getData('text/plain');
      if (!/[\r\n]/.test(text)) return;
      event.preventDefault();
      const input = event.currentTarget;
      input.setRangeText(text.replace(/[\r\n]+/g, ' '), input.selectionStart ?? 0, input.selectionEnd ?? 0, 'end');
      change(input.value);
    },
  };
  const notice = excess > 0 && <div className="tm-address-limit">
    <small id={warning} role="status">
      {t('Địa chỉ tối đa 120 ký tự. Hãy rút gọn thêm {n} ký tự.').replace('{n}', String(excess))}
    </small>
    <p aria-hidden="true" dir="auto">{query}</p>
  </div>;
  return { label, excess, input, notice };
}
