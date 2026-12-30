// Reserved for TripMate-managed publications. Never infer the role from a display name.
export const isEditorial = (uid: string) => /^tm-ed-v1-[a-f0-9]{20}$/.test(uid);
