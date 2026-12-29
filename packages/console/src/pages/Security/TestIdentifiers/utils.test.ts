import {
  isDuplicateIdentifier,
  isValidIdentifier,
  testIdentifiersFormParser,
  type TestIdentifiersFormData,
} from './utils';

describe('test identifiers utils', () => {
  it.each(['reviewer@example.com', ' reviewer@example.com ', '+1 (650) 253-0000', '16502530000'])(
    'accepts %p',
    (identifier) => {
      expect(isValidIdentifier(identifier)).toBe(true);
    }
  );

  it.each(['', 'reviewer', 'reviewer@', '+', '1650abc', '0000', '999'])(
    'rejects %p',
    (identifier) => {
      expect(isValidIdentifier(identifier)).toBe(false);
    }
  );

  it('finds duplicates regardless of the format', () => {
    const rows = ['+1 650 253 0000', '16502530000', 'A@example.com', 'a@example.com', 'b@b.co'].map(
      (identifier) => ({ identifier, code: '123456' })
    );
    expect(rows.map((_, index) => isDuplicateIdentifier(rows, index))).toEqual([
      true,
      true,
      true,
      true,
      false,
    ]);
  });

  it('converts between the form data and the config', () => {
    const formData: TestIdentifiersFormData = {
      identifiers: [
        { identifier: '+1 650 253 0000', code: '012345' },
        { identifier: ' reviewer@example.com ', code: '123456', expiresAt: 1_900_000_000_000 },
      ],
    };
    const config = {
      identifiers: [
        { phone: '16502530000', code: '012345' },
        { email: 'reviewer@example.com', code: '123456', expiresAt: 1_900_000_000_000 },
      ],
    };

    expect(testIdentifiersFormParser.toConfig(formData)).toEqual(config);
    expect(testIdentifiersFormParser.fromConfig(config)).toEqual({
      identifiers: [
        { identifier: '+16502530000', code: '012345', expiresAt: undefined },
        { identifier: 'reviewer@example.com', code: '123456', expiresAt: 1_900_000_000_000 },
      ],
    });
  });
});
