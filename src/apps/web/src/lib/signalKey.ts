// Same opaque identity as the authority's writeKey. A match is never used to prove membership or authorize a read.
export async function signalKey(scope: string, operation: string) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify([scope, operation])));
  return Array.from(new Uint8Array(hash).slice(0, 16), n => n.toString(16).padStart(2, '0')).join('');
}
