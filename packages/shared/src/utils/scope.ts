/** Split an OAuth scope string without reordering or deduplicating scopes. */
export const splitScope = (
  scope?: string,
  { separator = ' ', keepEmpty = false }: { separator?: string | RegExp; keepEmpty?: boolean } = {}
): string[] => {
  const scopes = scope?.split(separator) ?? [];
  return keepEmpty ? scopes : scopes.filter(Boolean);
};
