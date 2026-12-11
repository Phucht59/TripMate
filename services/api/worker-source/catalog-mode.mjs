export function admittedCatalog(catalog) {
  return catalog?.synthetic === true || (catalog?.schema === 1 && catalog.synthetic === false &&
    catalog.edition === 'singapore-reviewed' && /^b11-[0-9a-f]{24}$/.test(catalog.releaseId));
}
