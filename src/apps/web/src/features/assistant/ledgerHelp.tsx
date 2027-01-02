import { createContext, useContext, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { useSession } from '@/lib/session';
import { companionEnabled } from '@/lib/companion';
import { createExpensePointers, type AccountTrip, type ExpenseLocation, type Journal } from './contextHelp';

const pointers = createExpensePointers();
if (companionEnabled) useSession.subscribe((current, prior) => {
  if (current.generation !== prior.generation) pointers.clear();
});

function current(scope: AccountTrip) {
  const session = useSession.getState();
  return session.verified && session.user?.uid === scope.uid && session.generation === scope.generation;
}
export function rememberExpense(...args: Parameters<typeof pointers.remember>) {
  if (companionEnabled && current(args[0])) pointers.remember(...args);
}

// Only a mounted authorized ledger can issue a read-only view change.
// There is deliberately no callback for saving, retrying or making a payment.
type LedgerControl = {
  recent?: Journal;
  reveal: (target: Journal | 'recent') => boolean;
};
const Context = createContext<RefObject<LedgerControl | null> | null>(null);
export function LedgerHelpProvider({children}: {children: React.ReactNode}) {
  const control = useRef<LedgerControl | null>(null);
  return <Context.Provider value={control}>{children}</Context.Provider>;
}
export function useLedgerControl() { return useContext(Context); }

export function LedgerHelpTarget({scope, visibility, list, loaded, failed, select}: {
  scope: AccountTrip; visibility: Journal; list: RefObject<HTMLElement | null>;
  loaded: boolean; failed: boolean; select: (next: Journal) => void;
}) {
  const controlRef = useLedgerControl();
  const handled = useRef<ExpenseLocation>(undefined);
  const [requested, request] = useState<ExpenseLocation>();
  useLayoutEffect(() => {
    if (!controlRef || !current(scope)) return;
    controlRef.current = {
      recent:pointers.get(scope)?.visibility,
      reveal(target) {
        if (!current(scope) || !list.current?.isConnected || failed) return false;
        const location = target === 'recent' ? pointers.get(scope) : {visibility: target};
        if (!location) return false;
        select(location.visibility);
        request({...location});
        return true;
      },
    };
    return () => { controlRef.current = null; };
  });
  useLayoutEffect(() => {
    if (!requested || handled.current === requested || requested.visibility !== visibility || !list.current || !current(scope)) return;
    if (!loaded && !failed) return;
    handled.current = requested;
    const ledger = list.current;
    const row = requested.id && !failed && Array.from(ledger.querySelectorAll<HTMLElement>('[data-expense-id]'))
      .find(entry => entry.dataset.expenseId === requested.id);
    const target = row || Array.from(ledger.querySelectorAll<HTMLElement>('.tm-expense-filters button[aria-pressed=true],.tm-category-chooser select'))
      .find(el=>el.getClientRects().length>0);
    if (target) {
      if (row) row.setAttribute('tabindex','-1');
      target.focus({preventScroll:true});
      target.scrollIntoView({block:'center',behavior:'instant'});
    }
  },[requested,visibility,loaded,failed,list,scope]);
  return null;
}
