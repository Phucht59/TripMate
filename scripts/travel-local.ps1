# Local visual QA only. Dot-source from the repository root.
New-Item -ItemType Directory -Force -Path .local/refine | Out-Null
$env:GCLOUD_PROJECT='demo-tripmate-foundation'
$env:FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:9099'
$env:FIRESTORE_EMULATOR_HOST='127.0.0.1:8080'
$env:VITE_FIREBASE_PROJECT_ID=$env:GCLOUD_PROJECT
$env:VITE_FIREBASE_AUTH_EMULATOR_URL='http://127.0.0.1:9099'
$env:TRIPMATE_AUDIT_FIXTURE='.local/refine/demo.json'
$env:TRIPMATE_AUTH_ORIGINS='http://127.0.0.1:4173'
$env:TRIPMATE_PUBLIC_BROWSING='true'
