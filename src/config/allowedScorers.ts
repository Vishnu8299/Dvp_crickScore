// Keep this list aligned with ALLOWED_EMAILS in src/config/allowedScorers.ts
// This client-side list only controls UI visibility; real write enforcement is in firestore.rules.
export const ALLOWED_EMAILS = [
  'vishnuvardhanv046@gmail.com',
  'koteswararaorangineni147@gmail.com',
  'MAIN_SCORER@gmail.com',
  'BACKUP_SCORER@gmail.com',
] as const;
