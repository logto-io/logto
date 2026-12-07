import { z } from 'zod';

export type EmailMailbox = {
  email: string;
  name?: string;
};

export type ParseMailboxOptions = {
  /**
   * When `true`, accept any syntactically plausible `local@domain` address (such as IDN/EAI,
   * `a@localhost`, IP literals, or RFC 5322 `atext` characters like `!`) instead of Zod's stricter
   * `.email()` check. Intended for providers that validate addresses themselves.
   */
  loose?: boolean;
};

const unresolvedHandlebarRegex = /{{\s*[\w.]+\s*}}/;

/** Returns `true` when `value` still contains an unresolved Handlebars placeholder. */
export const hasUnresolvedHandlebar = (value: string): boolean =>
  unresolvedHandlebarRegex.test(value);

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

const isValidLooseDomain = (domain: string): boolean => {
  if (!domain || domain.startsWith('.') || domain.endsWith('.') || domain.includes('..')) {
    return false;
  }

  // Allow `:` only inside RFC 5322 domain literals such as `[IPv6:2001:db8::1]`.
  const isDomainLiteral = domain.startsWith('[') && domain.endsWith(']') && domain.length > 2;
  return !domain.includes(':') || isDomainLiteral;
};

const isLooseEmailAddress = (value: string): boolean => {
  if (!value || hasUnresolvedHandlebar(value) || /[\s"(),;<>]/.test(value)) {
    return false;
  }

  const atIndex = value.indexOf('@');
  if (atIndex <= 0 || atIndex !== value.lastIndexOf('@')) {
    return false;
  }

  return isValidLooseDomain(value.slice(atIndex + 1));
};

const parseEmailAddress = (value: string, options?: ParseMailboxOptions): string | undefined => {
  const cleaned = stripHeaderControlChars(value).trim();

  if (options?.loose) {
    return isLooseEmailAddress(cleaned) ? cleaned : undefined;
  }

  const result = emailAddressGuard.safeParse(cleaned);
  return result.success ? result.data : undefined;
};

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

const hasBalancedTrailingComment = (segment: string): boolean => {
  const lastIndex = segment.length - 1;
  const finalDepth = [...segment].reduce<number | undefined>((depth, character, index) => {
    if (depth === undefined) {
      return;
    }

    const nextDepth = character === '(' ? depth + 1 : character === ')' ? depth - 1 : depth;

    if (nextDepth < 0 || (nextDepth === 0 && index < lastIndex)) {
      return;
    }

    return nextDepth;
  }, 0);

  return finalDepth === 0;
};

/** Parse `email@domain (Comment)` linearly without regex backtracking. */
const parseCommentMailboxFormat = (value: string): { name?: string; email: string } | undefined => {
  if (!value.endsWith(')')) {
    return undefined;
  }

  const openParen = value.indexOf('(');
  if (openParen <= 0) {
    return undefined;
  }

  const email = value.slice(0, openParen).trim();
  if (!email || !email.includes('@') || /\s/.test(email)) {
    return undefined;
  }

  if (!hasBalancedTrailingComment(value.slice(openParen))) {
    return undefined;
  }

  const name = value.slice(openParen + 1, -1).trim();
  return { name: name.length > 0 ? name : undefined, email };
};

/** Parse `Name <email@domain>` or `email@domain (Name)` without regex to avoid polynomial backtracking. */
const parseMailboxFormat = (value: string): { name?: string; email: string } | undefined => {
  if (value.endsWith('>')) {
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
  }

  return parseCommentMailboxFormat(value);
};

/**
 * Parse an RFC 5322 mailbox (`email`, `Name <email>`, or `email (Name)`). Returns `undefined` when
 * the value is empty, retains unresolved placeholders, or does not contain a valid email address.
 */
export const parseMailbox = (
  value: string,
  options?: ParseMailboxOptions
): EmailMailbox | undefined => {
  const cleaned = stripHeaderControlChars(value).trim();

  if (!cleaned || hasUnresolvedHandlebar(cleaned)) {
    return undefined;
  }

  const parsed = parseMailboxFormat(cleaned);

  if (parsed) {
    const email = parseEmailAddress(sanitizeMailboxAddress(parsed.email), options);

    if (!email) {
      return undefined;
    }

    const name = parsed.name ? sanitizeMailboxDisplayName(parsed.name) : undefined;
    return {
      email,
      ...(name && name.length > 0 && { name }),
    };
  }

  const email = parseEmailAddress(cleaned, options);

  return email ? { email } : undefined;
};

type AddressListScanState = {
  items: string[];
  current: string;
  inQuotes: boolean;
  escaped: boolean;
  parenDepth: number;
  invalid: boolean;
};

const stepUnquotedAddressChar = (
  state: AddressListScanState,
  character: string
): AddressListScanState => {
  if (character === '(') {
    return { ...state, current: state.current + character, parenDepth: state.parenDepth + 1 };
  }

  if (character === ')') {
    return state.parenDepth === 0
      ? { ...state, invalid: true }
      : { ...state, current: state.current + character, parenDepth: state.parenDepth - 1 };
  }

  if (character === ',' && state.parenDepth === 0) {
    return { ...state, items: [...state.items, state.current.trim()], current: '' };
  }

  return { ...state, current: state.current + character };
};

const stepAddressListScan = (
  state: AddressListScanState,
  character: string
): AddressListScanState => {
  if (state.invalid) {
    return state;
  }

  if (state.escaped) {
    return { ...state, current: state.current + character, escaped: false };
  }

  if (character === '\\' && state.inQuotes) {
    return { ...state, current: state.current + character, escaped: true };
  }

  if (character === '"' && state.parenDepth === 0) {
    return { ...state, current: state.current + character, inQuotes: !state.inQuotes };
  }

  return state.inQuotes
    ? { ...state, current: state.current + character }
    : stepUnquotedAddressChar(state, character);
};

const splitAddressList = (value: string): string[] | undefined => {
  const result = [...value].reduce<AddressListScanState>(
    (state, character) => stepAddressListScan(state, character),
    {
      items: [],
      current: '',
      inQuotes: false,
      escaped: false,
      parenDepth: 0,
      invalid: false,
    }
  );

  if (result.invalid || result.inQuotes || result.parenDepth !== 0) {
    return undefined;
  }

  return [...result.items, result.current.trim()];
};

/**
 * Parse and format a single RFC 5322 mailbox or comma-separated mailbox list for header fields
 * such as `Reply-To`. Returns `undefined` when empty, containing unresolved placeholders, or
 * containing any invalid mailbox entry.
 */
export const parseMailboxList = (
  value: string,
  options?: ParseMailboxOptions
): string | undefined => {
  const cleaned = stripHeaderControlChars(value).trim();

  if (!cleaned || hasUnresolvedHandlebar(cleaned)) {
    return undefined;
  }

  const parts = splitAddressList(cleaned);

  if (!parts || parts.length === 0) {
    return undefined;
  }

  const parsed = parts.map((part) => parseMailbox(part, options));

  if (parsed.some((mailbox) => !mailbox)) {
    return undefined;
  }

  return parsed
    .filter((mailbox): mailbox is EmailMailbox => mailbox !== undefined)
    .map(({ email, name }) => formatMailbox(email, name))
    .join(', ');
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
  fallbackName?: string,
  options?: ParseMailboxOptions
): EmailMailbox => {
  const fallback = resolveFallbackMailbox(fallbackEmail, fallbackName);
  const value = stripHeaderControlChars(renderedSendFrom).trim();

  if (!value || hasUnresolvedHandlebar(value)) {
    return fallback;
  }

  const mailbox = parseMailbox(value, options);

  if (mailbox) {
    return mailbox;
  }

  const looksLikeAddress =
    Boolean(parseMailboxFormat(value)) || (value.includes('@') && !value.includes(' '));

  if (looksLikeAddress) {
    return fallback;
  }

  const safeName = sanitizeMailboxDisplayName(value);
  return {
    email: fallback.email,
    name: safeName.length > 0 ? safeName : fallback.name,
  };
};
