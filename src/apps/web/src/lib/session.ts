import { initializeApp } from 'firebase/app';
import { clearGuestPlans } from '@/state/guestPlans';
import { browserLocalPersistence, connectAuthEmulator, indexedDBLocalPersistence, initializeAuth, onIdTokenChanged, type User } from 'firebase/auth';
import { create } from 'zustand';
import { pendingCopies } from './copyIntent';
import { settleGuestFeed } from './communityStart';
import { useWorkspace } from '@/state/workspace';

const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID;
const apiKey = import.meta.env.VITE_FIREBASE_API_KEY;
const authDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN;
const appId = import.meta.env.VITE_FIREBASE_APP_ID;
const review = import.meta.env.MODE === 'device-review' && projectId === 'demo-tripmate-foundation'
  && location.protocol === 'https:' && import.meta.env.VITE_FIREBASE_AUTH_EMULATOR_URL === 'same-origin';
const emulator = review ? location.origin : import.meta.env.VITE_FIREBASE_AUTH_EMULATOR_URL;
const localMode = review || import.meta.env.DEV && /^http:\/\/127\.0\.0\.1:\d{1,5}$/.test(emulator ?? '') && /^demo-/.test(projectId ?? '');

export const firebaseAuth = projectId && (apiKey || localMode) && (appId || localMode)
  ? initializeAuth(initializeApp({ projectId, apiKey: apiKey || 'local-emulator', authDomain, appId }), {
    persistence: [indexedDBLocalPersistence, browserLocalPersistence],
  }) : null;

if (firebaseAuth && localMode) connectAuthEmulator(firebaseAuth, emulator, { disableWarnings: true });

export const useSession = create<{ user: User | null; verified: boolean; ready: boolean; generation: number }>(() => ({
  user: null, verified: false, ready: !firebaseAuth, generation: 0,
}));

useSession.subscribe((state, previous) => {
  if (state.ready && (!previous.ready || state.user?.uid !== previous.user?.uid)) {
    pendingCopies.select(state.user?.uid ?? null);
  }
});

if (firebaseAuth) {
  onIdTokenChanged(firebaseAuth, user => {
    if (user || useSession.getState().user) clearGuestPlans();
    settleGuestFeed(!!user);
    useWorkspace.getState().setActor(user?.uid ?? null);
    useSession.setState(state => ({
      user, verified: user?.emailVerified === true, ready: true,
      generation: state.user?.uid === user?.uid && state.verified === (user?.emailVerified === true)
        ? state.generation : state.generation + 1,
    }));
  });
}
