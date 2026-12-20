// The blob belongs to this reader. A fingerprint confirms byte identity,
// never access. Ignore a failed local read and let the viewer fetch afresh.
export async function photoDigest(file: Blob) {
  try {
    const hash = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
    return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
  } catch {
    return undefined;
  }
}
