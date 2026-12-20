import { createContext } from 'react';

// Actor-scoped routing hint only. It cannot select a room or authorize its contents.
// A null hint suspends the inbox while the document is in the background.
export const InboxHint = createContext<string | null | undefined>(undefined);
