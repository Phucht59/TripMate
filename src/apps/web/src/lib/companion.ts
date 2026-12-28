// Experimental changes are opt-in and cannot run on a live project.
export const companionEnabled=import.meta.env.VITE_TRIPMATE_COMPANION==='on' &&
  import.meta.env.VITE_FIREBASE_PROJECT_ID==='demo-tripmate-foundation' &&
  !!import.meta.env.VITE_FIREBASE_AUTH_EMULATOR_URL;
