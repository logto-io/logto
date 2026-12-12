export const decapitalize = (value: string) => value.charAt(0).toLowerCase() + value.slice(1);

export const getLocalizedValue = (
  resource: Record<string, string>,
  languages: readonly string[]
) => {
  const language = languages.find((tag) => resource[tag]);
  return language ? resource[language] : undefined;
};
