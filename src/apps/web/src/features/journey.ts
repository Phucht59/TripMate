import type { z } from 'zod';
import type { operationReceipt, tripReadResult } from '@tripmate/api-contract';
import type { mutation, privateTrip, tripListEntry } from '@tripmate/api-contract/journey';
import { useSession } from '@/lib/session';
import { api, TripMateError } from '@/lib/api';
import {pendingPlan} from '@/lib/betaEvents';

export type TripResult = z.infer<typeof tripReadResult>;
export type TripSummary = TripResult['trip'];
export type Stop = TripResult['activities'][number] & { sharedNote?: string; alternativeId?:string };
export type TripEntry = z.infer<typeof tripListEntry>;
export type TripMutation = z.infer<typeof mutation>;
export type PersonalTrip = z.infer<typeof privateTrip>;
export type Receipt = z.infer<typeof operationReceipt>;

const dateFormatters = new Map<string, Intl.DateTimeFormat>();
export function localDate(timezone: string, now = new Date()) {
  let formatter = dateFormatters.get(timezone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: timezone });
    dateFormatters.set(timezone, formatter);
  }
  const parts = Object.fromEntries(formatter.formatToParts(now).map(part => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function phase(trip: TripSummary, now = new Date()) {
  if (!trip.startDate) return 'undated';
  const day = localDate(trip.timezone, now);
  if (day < trip.startDate) return 'upcoming';
  if (day > (trip.endDate ?? trip.startDate)) return 'past';
  return 'active';
}

export const phaseLabels = { undated: 'Chưa chốt ngày', upcoming: 'Sắp đi', active: 'Đang đi', past: 'Đã qua' } as const;

export function mapEmbed([lat, lon]: [number, number]) {
  const query = new URLSearchParams({
    bbox: [lon - 0.014, lat - 0.01, lon + 0.014, lat + 0.01].join(','),
    marker: `${lat},${lon}`, layer: 'mapnik',
  });
  return `https://www.openstreetmap.org/export/embed.html?${query}`;
}

export async function applyTrip(tripId: string, input: TripMutation, retry = false, previous?:Stop) {
  // Bind the receipt and any resulting write to the same actor.
  const generation = useSession.getState().generation;
  const path = `/v1/trips/${tripId}/apply`;
  const confirmedPlan = pendingPlan(path,input,previous);
  if (retry) {
    try {
      const receipt = await api<Receipt>(`/v1/operations/${input.operationId}`, { generation });
      if (receipt.operationId === input.operationId && receipt.status === 'confirmed') return receipt;
      // Only a missing receipt can justify sending the same operation again.
      throw new TripMateError(503, 'authority-unavailable');
    } catch (error) {
      if (!(error instanceof TripMateError) || error.status !== 404) throw error;
    }
  }
  const receipt = await api<Receipt>(path, { method: 'POST', body: input, generation });
  if (receipt.operationId===input.operationId && receipt.status==='confirmed') confirmedPlan?.();
  return receipt;
}
