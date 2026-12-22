export const searchText = (text: string) => text.toLocaleLowerCase('vi').normalize('NFD')
  .replace(/\p{M}/gu, '').replace(/đ/g, 'd').trim().replace(/\s+/g, ' ');

// Join syllables within a field, without matching across the end of one
// label and the start of an unrelated one.
export function matchesSearch(query:string, ...fields: (string | null | undefined)[]) {
  const term = searchText(query);
  const joined = term.replaceAll(' ', '');
  return !term || fields.some(field => {
    const normal = searchText(field ?? '');
    return normal.includes(term) || (joined.length >= 4 && normal.replaceAll(' ', '').includes(joined));
  });
}
