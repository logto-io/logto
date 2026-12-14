export const prefix = 'ProviderToken';
export type Prefix = typeof prefix;

export enum Type {
  Retrieve = 'Retrieve',
  Grant = 'Grant',
  Revoke = 'Revoke',
}

export type LogKey = `${Prefix}.${Type}`;
