import { isJsonObject } from './json';

jest.mock('i18next', () => ({
  t: (key: string) => key,
}));

describe('isJsonObject', () => {
  it('returns true for JSON objects', () => {
    expect(isJsonObject('{}')).toBe(true);
    expect(isJsonObject('{"key": "value"}')).toBe(true);
  });

  it('returns false for JSON arrays', () => {
    expect(isJsonObject('[]')).toBe(false);
    expect(isJsonObject('[1, 2]')).toBe(false);
  });

  it('returns false for null', () => {
    expect(isJsonObject('null')).toBe(false);
  });

  it('returns false for JSON strings', () => {
    expect(isJsonObject('"value"')).toBe(false);
  });

  it('returns false for JSON numbers', () => {
    expect(isJsonObject('42')).toBe(false);
  });

  it('returns false for invalid JSON', () => {
    expect(isJsonObject('{invalid}')).toBe(false);
    expect(isJsonObject('')).toBe(false);
  });
});
