// A suggestion lives only as long as the captured file. Keep group addresses
// out of navigation history and persisted drafts until explicitly selected.
export const captureStops = new WeakMap<File, {
  tripId: string;
  revision: number;
  placeId?: string | null;
  location?: string | null;
}>();
