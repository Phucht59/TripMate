// Build for the verified production pair or for an isolated local trial.
const local=import.meta.env.VITE_FIREBASE_PROJECT_ID==='demo-tripmate-foundation' &&
  !!import.meta.env.VITE_FIREBASE_AUTH_EMULATOR_URL;
const live=import.meta.env.MODE==='production' && import.meta.env.VITE_TRIPMATE_DISC==='smart' &&
  import.meta.env.VITE_FIREBASE_PROJECT_ID==='tripmate-518b6' &&
  import.meta.env.VITE_API_BASE_URL==='https://api.heytripmate.me' &&
  !import.meta.env.VITE_FIREBASE_AUTH_EMULATOR_URL;
export const companionEnabled=import.meta.env.VITE_TRIPMATE_COMPANION==='on' && (local || live);
