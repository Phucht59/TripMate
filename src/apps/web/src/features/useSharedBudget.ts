import type {z} from 'zod';
import type {expensesOverview} from '@tripmate/api-contract/journey';
import {readResource,TripMateError,useResource} from '@/lib/api';

type Budget=Pick<z.infer<typeof expensesOverview>,'budget'|'sharedActual'>;

// The planner and Today show only shared totals. QuickExpense obtains
// the current roster when the sheet opens, before accepting a split.
async function loadBudget(path:string,signal:AbortSignal){
  try {
    return await readResource<Budget>(path,signal);
  } catch(error) {
    // The one-sided demo ledger predates shared-summary. Production
    // access failures must never trigger a second, broader request.
    if(import.meta.env.VITE_FIREBASE_PROJECT_ID!=='demo-tripmate-foundation' ||
       !(error instanceof TripMateError && error.status===404))throw error;
    return readResource<Budget>(path.replace(/shared-summary$/,'overview'),signal);
  }
}

export function useSharedBudget(tripId?:string){
  return useResource<Budget>(tripId ? '/v1/trips/'+tripId+'/expenses/shared-summary' : null,loadBudget);
}
