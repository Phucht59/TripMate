export function admittedCatalog(catalog) {
  return (process.env.FIRESTORE_EMULATOR_HOST && !process.env.VERCEL && !process.env.TRIPMATE_ENV && catalog?.synthetic === true) || (catalog?.schema === 1 && catalog.synthetic === false &&
    catalog.edition === 'singapore-reviewed' && /^b11-[0-9a-f]{24}$/.test(catalog.releaseId));
}
