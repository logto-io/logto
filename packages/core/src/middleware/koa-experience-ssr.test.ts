import { Theme, ssrPlaceholder } from '@logto/schemas';

import { mockSignInExperience } from '#src/__mocks__/sign-in-experience.js';
import { MockTenant } from '#src/test-utils/tenant.js';
import { createContextWithRouteParameters } from '#src/utils/test-utils.js';

import koaExperienceSsr from './koa-experience-ssr.js';

const { jest } = import.meta;

const readSsrData = (body: string): Record<string, unknown> => {
  const serialized = /Object\.freeze\((?<json>[\S\s]+)\);/.exec(body)?.groups?.json;

  return JSON.parse(serialized!) as Record<string, unknown>;
};

describe('koaExperienceSsr()', () => {
  const phrases = { foo: 'bar' };
  const baseCtx = Object.freeze({
    ...createContextWithRouteParameters({}),
    query: {},
    set: jest.fn(),
  });
  const tenant = new MockTenant(
    undefined,
    {
      customPhrases: {
        findAllCustomLanguageTags: jest.fn().mockResolvedValue([]),
      },
    },
    undefined,
    {
      signInExperiences: {
        getFullSignInExperience: jest.fn().mockResolvedValue(mockSignInExperience),
      },
      phrases: { getPhrases: jest.fn().mockResolvedValue(phrases) },
    }
  );

  const next = jest.fn().mockReturnValue(Promise.resolve());

  const ctxWithCookie = (cookie: string) => ({
    ...baseCtx,
    path: '/',
    body: `<script>const logtoSsr=${ssrPlaceholder};</script>`,
    cookies: { ...baseCtx.cookies, get: jest.fn().mockReturnValue(cookie) },
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should call next() and do nothing if the response body is not a string', async () => {
    const symbol = Symbol('nothing');
    const ctx = { ...baseCtx, body: symbol };
    await koaExperienceSsr(tenant.libraries, tenant.queries)(ctx, next);
    expect(next).toHaveBeenCalledTimes(1);
    expect(ctx.body).toBe(symbol);
  });

  it('should call next() and do nothing if the request path is not an index path', async () => {
    const ctx = { ...baseCtx, path: '/foo', body: '...' };
    await koaExperienceSsr(tenant.libraries, tenant.queries)(ctx, next);
    expect(next).toHaveBeenCalledTimes(1);
    expect(ctx.body).toBe('...');
  });

  it('should call next() and do nothing if the required placeholders are not present', async () => {
    const ctx = { ...baseCtx, path: '/', body: '...' };
    await koaExperienceSsr(tenant.libraries, tenant.queries)(ctx, next);
    expect(next).toHaveBeenCalledTimes(1);
    expect(ctx.body).toBe('...');
  });

  it('should prefetch the experience data and inject it into the HTML response', async () => {
    const ctx = {
      ...baseCtx,
      path: '/',
      body: `<script>
        const logtoSsr=${ssrPlaceholder};
      </script>`,
    };
    await koaExperienceSsr(tenant.libraries, tenant.queries)(ctx, next);
    expect(next).toHaveBeenCalledTimes(1);
    expect(ctx.body).not.toContain(ssrPlaceholder);
    expect(ctx.body).toContain('const logtoSsr=Object.freeze(');

    // Extract and parse the injected JSON rather than comparing against a bare `JSON.stringify`, which
    // would diverge from `serializeSsrData`'s `<`/`>`/`&` escaping the moment the mock gains such a char.
    // Anchor on the trailing `);` so the greedy capture stops at the genuine `Object.freeze(...)` close.
    const serialized = /Object\.freeze\((?<json>[\S\s]+)\);/.exec(ctx.body)?.groups?.json;
    expect(serialized).toBeTruthy();
    expect(JSON.parse(serialized!)).toEqual({
      signInExperience: { data: mockSignInExperience },
      phrases: { lng: 'en', data: phrases },
    });
  });

  describe('theme override from the flow cookie', () => {
    it('should surface the theme so every page of the flow renders with it', async () => {
      const ctx = ctxWithCookie(JSON.stringify({ appId: 'app_123', theme: Theme.Dark }));
      await koaExperienceSsr(tenant.libraries, tenant.queries)(ctx, next);

      expect(readSsrData(ctx.body)).toMatchObject({
        signInExperience: { appId: 'app_123', theme: Theme.Dark },
      });
    });

    it('should omit the theme when the flow carries none', async () => {
      const ctx = ctxWithCookie(JSON.stringify({ appId: 'app_123' }));
      await koaExperienceSsr(tenant.libraries, tenant.queries)(ctx, next);

      expect(readSsrData(ctx.body).signInExperience).not.toHaveProperty('theme');
    });

    it('should keep the other overrides when the cookie theme was tampered with', async () => {
      const ctx = ctxWithCookie(JSON.stringify({ appId: 'app_123', theme: 'sepia' }));
      await koaExperienceSsr(tenant.libraries, tenant.queries)(ctx, next);

      const { signInExperience } = readSsrData(ctx.body) as {
        signInExperience: Record<string, unknown>;
      };

      expect(signInExperience.appId).toBe('app_123');
      expect(signInExperience.theme).toBeUndefined();
    });
  });

  describe('requested languages from the flow cookie', () => {
    it('should surface them and render the phrases in the requested language', async () => {
      const ctx = ctxWithCookie(JSON.stringify({ appId: 'app_123', uiLocales: 'de' }));
      await koaExperienceSsr(tenant.libraries, tenant.queries)(ctx, next);

      expect(readSsrData(ctx.body)).toMatchObject({
        signInExperience: { appId: 'app_123', uiLocales: 'de' },
        phrases: { lng: 'de' },
      });
      expect(ctx.set).toHaveBeenCalledWith('Content-Language', 'de');
    });

    it('should prefer the `lng` query parameter for the phrases', async () => {
      const ctx = {
        ...ctxWithCookie(JSON.stringify({ appId: 'app_123', uiLocales: 'de' })),
        query: { lng: 'fr' },
      };
      await koaExperienceSsr(tenant.libraries, tenant.queries)(ctx, next);

      expect(readSsrData(ctx.body)).toMatchObject({ phrases: { lng: 'fr' } });
    });
  });

  it('should inline custom CSS into the <head> when present', async () => {
    (tenant.libraries.signInExperiences.getFullSignInExperience as jest.Mock).mockResolvedValueOnce(
      { ...mockSignInExperience, customCss: '.foo { color: red; }' }
    );

    const ctx = {
      ...baseCtx,
      path: '/',
      body: `<head><script>const logtoSsr=${ssrPlaceholder};</script></head>`,
    };
    await koaExperienceSsr(tenant.libraries, tenant.queries)(ctx, next);

    expect(ctx.body).toContain('<style data-custom-css>.foo { color: red; }</style></head>');
  });

  it('should escape the `</style>` sequence in custom CSS to avoid breaking out of the tag', async () => {
    (tenant.libraries.signInExperiences.getFullSignInExperience as jest.Mock).mockResolvedValueOnce(
      {
        ...mockSignInExperience,
        customCss: 'body::before { content: "</style>"; }',
      }
    );

    const ctx = {
      ...baseCtx,
      path: '/',
      body: `<head><script>const logtoSsr=${ssrPlaceholder};</script></head>`,
    };
    await koaExperienceSsr(tenant.libraries, tenant.queries)(ctx, next);

    // The dangerous `</style` becomes `<\/style`, which the HTML parser cannot treat as an end tag.
    expect(ctx.body).toContain('content: "<\\/style>"');
  });

  // The regex matches the `</style` prefix without requiring the closing `>`, so every end-tag variant
  // the HTML parser accepts — uppercase, or whitespace before `>` — is defused the same way.
  it.each(['</STYLE>', '</style >', '</style\n>'])(
    'should escape the `%s` end-tag variant in custom CSS',
    async (variant) => {
      (
        tenant.libraries.signInExperiences.getFullSignInExperience as jest.Mock
      ).mockResolvedValueOnce({
        ...mockSignInExperience,
        customCss: `body::before { content: "${variant}"; }`,
      });

      const ctx = {
        ...baseCtx,
        path: '/',
        body: `<head><script>const logtoSsr=${ssrPlaceholder};</script></head>`,
      };
      await koaExperienceSsr(tenant.libraries, tenant.queries)(ctx, next);

      // `</style`/`</STYLE` is broken to `<\/...`; the literal text after it (space/newline/`>`) is intact.
      expect(ctx.body).toContain(`content: "${variant.replace(/<\/(style)/i, '<\\/$1')}"`);
      expect(ctx.body).not.toMatch(/content: "<\/(?:style|STYLE)/);
    }
  );

  it('should insert `$`-sequences in custom CSS verbatim, not expand them as replacement patterns', async () => {
    // `$$`/`$&`/`` $` ``/`$'` are `String.prototype.replace` patterns; in a *string* replacement `$'` would
    // expand to the document tail after the `</head>` match and corrupt the stylesheet. The replacement
    // function must insert the CSS literally.
    const css = 'a::before { content: "$$ $& $` $\'"; }';
    (tenant.libraries.signInExperiences.getFullSignInExperience as jest.Mock).mockResolvedValueOnce(
      {
        ...mockSignInExperience,
        customCss: css,
      }
    );

    const ctx = {
      ...baseCtx,
      path: '/',
      body: `<head><script>const logtoSsr=${ssrPlaceholder};</script></head>`,
    };
    await koaExperienceSsr(tenant.libraries, tenant.queries)(ctx, next);

    expect(ctx.body).toContain(`<style data-custom-css>${css}</style></head>`);
  });

  it('should escape characters in the SSR JSON so embedded data cannot break out of the <script>', async () => {
    (tenant.libraries.signInExperiences.getFullSignInExperience as jest.Mock).mockResolvedValueOnce(
      { ...mockSignInExperience, customContent: { '/sign-in': '</script>' } }
    );

    const ctx = {
      ...baseCtx,
      path: '/',
      body: `<head><script>const logtoSsr=${ssrPlaceholder};</script></head>`,
    };
    await koaExperienceSsr(tenant.libraries, tenant.queries)(ctx, next);

    // The `</script>` carried in the SSR data must be emitted in escaped `\uXXXX` form, never as a
    // literal tag that would close the inline `window.logtoSsr` <script> element early. Asserting the
    // escaped form (rather than counting `</script>` occurrences) is robust to the served template adding
    // its own <script> tags.
    expect(ctx.body).toContain('\\u003c/script\\u003e');
  });

  it('should not let a `$`-sequence in SSR data re-inject document text into the inline <script>', async () => {
    // `String.prototype.replace` interprets `$'` (and `$&`/`` $` ``/`$$`) in a *string* replacement, so a
    // `$'` value would expand to the document text after the placeholder — re-injecting an unescaped
    // `</script>` that `serializeSsrData`'s escaping cannot defuse. The replacement function inserts it
    // verbatim instead.
    (tenant.libraries.signInExperiences.getFullSignInExperience as jest.Mock).mockResolvedValueOnce(
      {
        ...mockSignInExperience,
        customContent: { '/sign-in': "x$'y" },
      }
    );

    const ctx = {
      ...baseCtx,
      path: '/',
      body: `<head><script>const logtoSsr=${ssrPlaceholder};</script></head>`,
    };
    await koaExperienceSsr(tenant.libraries, tenant.queries)(ctx, next);

    // The template carries exactly one `</script>`; a `$'` breakout would emit a second, unescaped one.
    // Counting directly (not via the greedy `Object.freeze(...)` capture, which could swallow the
    // injected tail and still parse a valid prefix) is what actually catches the breakout.
    expect(ctx.body.match(/<\/script>/g)).toHaveLength(1);

    // And the `$'` must round-trip unchanged — it is data, not a replacement pattern.
    const serialized = /Object\.freeze\((?<json>[\S\s]+)\);/.exec(ctx.body)?.groups?.json;
    expect(serialized).toBeTruthy();
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- test parses known JSON
    const parsed = JSON.parse(serialized!);
    expect(parsed.signInExperience.data.customContent['/sign-in']).toBe("x$'y");
  });

  it('should produce SSR JSON that still parses back to the original data after escaping', async () => {
    (tenant.libraries.signInExperiences.getFullSignInExperience as jest.Mock).mockResolvedValueOnce(
      { ...mockSignInExperience, customContent: { '/sign-in': '<a>&</a>' } }
    );

    const ctx = {
      ...baseCtx,
      path: '/',
      body: `<head><script>const logtoSsr=${ssrPlaceholder};</script></head>`,
    };
    await koaExperienceSsr(tenant.libraries, tenant.queries)(ctx, next);

    // The `\uXXXX` escapes must decode back to the original characters when parsed, so the escaping is
    // safe (no data corruption) while still preventing tag breakout.
    const serialized = /Object\.freeze\((?<json>[\S\s]+)\);/.exec(ctx.body)?.groups?.json;
    expect(serialized).toBeTruthy();

    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- test parses known JSON
    const parsed = JSON.parse(serialized!);
    expect(parsed.signInExperience.data.customContent['/sign-in']).toBe('<a>&</a>');
  });

  it('should escape U+2028/U+2029 so the inline `Object.freeze(...)` expression stays parseable', async () => {
    // U+2028 (LINE SEPARATOR) and U+2029 (PARAGRAPH SEPARATOR) are valid in JSON but are line
    // terminators in a JS string literal, so left literal they would break the embedded expression.
    // Build the value from code points so this source file stays pure ASCII.
    const original = `a${String.fromCodePoint(0x20_28)}b${String.fromCodePoint(0x20_29)}c`;
    (tenant.libraries.signInExperiences.getFullSignInExperience as jest.Mock).mockResolvedValueOnce(
      { ...mockSignInExperience, customContent: { '/sign-in': original } }
    );

    const ctx = {
      ...baseCtx,
      path: '/',
      body: `<head><script>const logtoSsr=${ssrPlaceholder};</script></head>`,
    };
    await koaExperienceSsr(tenant.libraries, tenant.queries)(ctx, next);

    // The literal separators must not survive in the emitted source, but their escapes must.
    expect(ctx.body).not.toContain(String.fromCodePoint(0x20_28));
    expect(ctx.body).not.toContain(String.fromCodePoint(0x20_29));
    expect(ctx.body).toContain('\\u2028');
    expect(ctx.body).toContain('\\u2029');

    // The escaped form must still decode back to the original once parsed.
    const serialized = /Object\.freeze\((?<json>[\S\s]+)\);/.exec(ctx.body)?.groups?.json;
    expect(serialized).toBeTruthy();
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- test parses known JSON
    const parsed = JSON.parse(serialized!);
    expect(parsed.signInExperience.data.customContent['/sign-in']).toBe(original);
  });

  it('should not inline custom CSS in preview mode', async () => {
    (tenant.libraries.signInExperiences.getFullSignInExperience as jest.Mock).mockResolvedValueOnce(
      { ...mockSignInExperience, customCss: '.foo { color: red; }' }
    );

    const ctx = {
      ...baseCtx,
      path: '/',
      query: { preview: 'true' },
      body: `<head><script>const logtoSsr=${ssrPlaceholder};</script></head>`,
    };
    await koaExperienceSsr(tenant.libraries, tenant.queries)(ctx, next);

    // Preview is driven live by postMessage + react-helmet; the server must not inline saved CSS.
    expect(ctx.body).not.toContain('<style data-custom-css>');
  });

  it('should treat an array-valued `preview` query param as preview mode and skip inlining', async () => {
    // Koa parses `?preview=true&preview=x` into `['true', 'x']`; a bare `!== 'true'` check would treat it
    // as non-preview and inline the saved CSS during a preview load.
    (tenant.libraries.signInExperiences.getFullSignInExperience as jest.Mock).mockResolvedValueOnce(
      {
        ...mockSignInExperience,
        customCss: '.foo { color: red; }',
      }
    );

    const ctx = {
      ...baseCtx,
      path: '/',
      query: { preview: ['true', 'x'] },
      body: `<head><script>const logtoSsr=${ssrPlaceholder};</script></head>`,
    };
    await koaExperienceSsr(tenant.libraries, tenant.queries)(ctx, next);

    expect(ctx.body).not.toContain('<style data-custom-css>');
  });
});
