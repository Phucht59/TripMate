// Use elapsed time for a loaded page. Starting at request dispatch is
// conservative: a slow response must never extend a story's visibility.
export function storyDeadline(expiresAt:number, serverNow:number|undefined, started:number, wallTime:number) {
  const remaining = expiresAt - (serverNow ?? wallTime);
  return started + Math.max(0, Math.min(remaining, 86_400_000));
}
