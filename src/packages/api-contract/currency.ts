import { z } from 'zod';

export const currencyCode = z.string().regex(/^[A-Z]{3}$/).refine(value => Intl.supportedValuesOf('currency').includes(value));
export function currencyDigits(currency: string) {
  return new Intl.NumberFormat('en', { style:'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2;
}

// Compare the round trip, not the product: 0.29 * 100 is not exactly 29.
// An epsilon would silently accept tiny positive entries as zero.
export function fitsCurrency(amount: number, currency: string) {
  const factor = 10 ** currencyDigits(currency);
  const minor = Math.round(amount * factor);
  return Number.isSafeInteger(minor) && minor / factor === amount;
}
