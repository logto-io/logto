import { z } from 'zod';

export type EmailMailbox = {
  email: string;
  name?: string;
};

/** Strip ASCII control characters that must not appear in SMTP header fields (RFC 5322). */
export const stripHeaderControlChars = (value: string): string =>
  [...value]
    .filter((character) => {
      const code = character.codePointAt(0);
      return code !== undefined && code > 31 && code !== 127;
    })
    .join('');

/** Validates a bare email address after stripping ASCII control characters and trimming whitespace. */
export const emailAddressGuard = z
  .string()
  .transform((value) => stripHeaderControlChars(value).trim())
  .pipe(z.string().email());

/**
 * Sanitize a display name for `From: Name <addr>` so CR/LF cannot inject extra headers and
 * angle brackets cannot break the mailbox token.
 */
export const sanitizeMailboxDisplayName = (name: string): string =>
  stripHeaderControlChars(name).replaceAll('<', '').replaceAll('>', '').trim();

/** Local-part angle brackets from malformed `Name <…>` input must not break the outer mailbox token. */
export const sanitizeMailboxAddress = (address: string): string =>
  stripHeaderControlChars(address).replaceAll('<', '').replaceAll('>', '').trim();

export const formatMailbox = (email: string, name?: string): string => {
  const sanitizedEmail = sanitizeMailboxAddress(email);
  if (!name) {
    return sanitizedEmail;
  }

  const safeName = sanitizeMailboxDisplayName(name);
  return safeName.length > 0 ? `${safeName} <${sanitizedEmail}>` : sanitizedEmail;
};

/** Parse `Name <email@domain>` without regex to avoid polynomial backtracking on untrusted input. */
const parseMailboxFormat = (value: string): { name?: string; email: string } | undefined => {
  if (!value.endsWith('>')) {
    return undefined;
  }

  const closeBracket = value.length - 1;
  const prefix = value.slice(0, closeBracket);
  const lastGtBeforeEnd = prefix.lastIndexOf('>');
  const searchFrom = lastGtBeforeEnd === -1 ? 0 : lastGtBeforeEnd + 1;
  const openBracket = value.indexOf('<', searchFrom);

  if (openBracket === -1 || closeBracket <= openBracket) {
    return undefined;
  }

  const email = value.slice(openBracket + 1, closeBracket).trim();
  if (!email) {
    return undefined;
  }

  const name = value.slice(0, openBracket).trim();
  return { name: name.length > 0 ? name : undefined, email };
};

/**
 * Parse a strict RFC 5322 mailbox (`email` or `Name <email>`). Returns `undefined` when the value
 * is empty, retains unresolved placeholders, or does not contain a valid email address.
 */
export const parseMailbox = (value: string): EmailMailbox | undefined => {
  const cleaned = stripHeaderControlChars(value).trim();

  if (!cleaned) {
    return undefined;
  }

  const parsed = parseMailboxFormat(cleaned);

  if (parsed) {
    const emailResult = emailAddressGuard.safeParse(sanitizeMailboxAddress(parsed.email));

    if (!emailResult.success) {
      return undefined;
    }

    const name = parsed.name ? sanitizeMailboxDisplayName(parsed.name) : undefined;
    return {
      email: emailResult.data,
      ...(name && name.length > 0 && { name }),
    };
  }

  const emailResult = emailAddressGuard.safeParse(cleaned);

  return emailResult.success ? { email: emailResult.data } : undefined;
};

const resolveFallbackMailbox = (fallbackEmail: string, fallbackName?: string): EmailMailbox => {
  const cleanedFallback = stripHeaderControlChars(fallbackEmail).trim();
  const parsedFallback = parseMailboxFormat(cleanedFallback);

  if (parsedFallback) {
    const rawName = fallbackName ?? parsedFallback.name;
    const safeName = rawName ? sanitizeMailboxDisplayName(rawName) : undefined;
    return {
      email: sanitizeMailboxAddress(parsedFallback.email),
      name: safeName && safeName.length > 0 ? safeName : undefined,
    };
  }

  const safeName = fallbackName ? sanitizeMailboxDisplayName(fallbackName) : undefined;
  return {
    email: sanitizeMailboxAddress(fallbackEmail),
    name: safeName && safeName.length > 0 ? safeName : undefined,
  };
};

export const parseSendFrom = (
  renderedSendFrom: string,
  fallbackEmail: string,
  fallbackName?: string
): { email: string; name?: string } => {
  const fallback = resolveFallbackMailbox(fallbackEmail, fallbackName);
  const value = stripHeaderControlChars(renderedSendFrom).trim();

  if (!value) {
    return fallback;
  }

  const parsed = parseMailboxFormat(value);

  if (parsed) {
    const email = sanitizeMailboxAddress(parsed.email);

    if (!emailAddressGuard.safeParse(email).success) {
      return fallback;
    }

    const name = parsed.name ? sanitizeMailboxDisplayName(parsed.name) : undefined;
    return {
      email,
      name: name && name.length > 0 ? name : undefined,
    };
  }

  if (value.includes('@') && !value.includes(' ')) {
    const email = sanitizeMailboxAddress(value);

    if (!emailAddressGuard.safeParse(email).success) {
      return fallback;
    }

    return { email, name: undefined };
  }

  const safeName = sanitizeMailboxDisplayName(value);
  return {
    email: fallback.email,
    name: safeName.length > 0 ? safeName : fallback.name,
  };
};
