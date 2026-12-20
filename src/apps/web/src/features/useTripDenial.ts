import { useLayoutEffect, useRef } from 'react';
import { TripMateError } from '@/lib/api';

export function isTripDenial(error: unknown): error is TripMateError {
  return error instanceof TripMateError && [401,403,404,410].includes(error.status);
}

// A refusal can mean a deleted row or a lost trip grant. Hide the workspace
// until the trip endpoint distinguishes them. Activity reconnects effects
// on restore, so only check once per denial.
export function useTripDenial(recheck: (() => void) | undefined, error: unknown, loading = false) {
  const checked = useRef(false);
  const denied = isTripDenial(error);
  useLayoutEffect(() => {
    if (denied && !checked.current) {
      checked.current = true;
      recheck?.();
    } else if (!denied && !loading) checked.current = false;
  }, [denied, loading, recheck]);
  return denied;
}
