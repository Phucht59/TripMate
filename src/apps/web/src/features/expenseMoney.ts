import {useLanguage} from '@/lib/language';

export function money(amount: number, currency: string, fromMinor = false) {
  const format = new Intl.NumberFormat(useLanguage.getState().language, { style: 'currency', currency });
  const factor = 10 ** (format.resolvedOptions().maximumFractionDigits ?? 2);
  return format.format(fromMinor ? amount / factor : amount);
}
