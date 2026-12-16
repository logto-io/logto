import type { EmailContent } from '@aws-sdk/client-sesv2';
import { SendEmailCommand, SESv2Client } from '@aws-sdk/client-sesv2';
import type { AwsCredentialIdentity } from '@aws-sdk/types';
import { parseSendFrom, type RenderedEmailTemplate } from '@logto/connector-kit';

import type { AwsSesConfig } from './types.js';

export const makeClient = (
  accessKeyId: string,
  secretAccessKey: string,
  region: string
): SESv2Client => {
  const credentials: AwsCredentialIdentity = {
    accessKeyId,
    secretAccessKey,
  };

  return new SESv2Client({ credentials, region });
};

export const makeEmailContent = ({
  subject,
  content,
  contentType = 'text/html',
}: Pick<RenderedEmailTemplate, 'subject' | 'content' | 'contentType'>): EmailContent => {
  return {
    Simple: {
      Subject: { Data: subject, Charset: 'utf8' },
      Body:
        contentType === 'text/plain'
          ? // SES assumes 7-bit ASCII unless a charset is given.
            { Text: { Data: content, Charset: 'utf8' } }
          : { Html: { Data: content } },
    },
  };
};

/** `parseSendFrom` keeps the quotes of `"Name" <addr>`; strip them and undo the escapes. */
const unquote = (name: string): string =>
  name.length > 1 && name.startsWith('"') && name.endsWith('"')
    ? name.slice(1, -1).replaceAll(/\\(.)/g, '$1')
    : name;

/** Max bytes per encoded-word: `=?UTF-8?B?` + base64 + `?=` must stay within 75 characters. */
const maxEncodedWordBytes = 45;

/** RFC 2047 encoded-words for `name`, split at UTF-8 character boundaries, joined by spaces. */
const encodeDisplayName = (name: string): string => {
  const chunks = [...name].reduce<string[]>((accumulator, character) => {
    const last = accumulator.at(-1);

    return last !== undefined && Buffer.byteLength(last + character, 'utf8') <= maxEncodedWordBytes
      ? [...accumulator.slice(0, -1), last + character]
      : [...accumulator, character];
  }, []);

  return chunks
    .map((chunk) => `=?UTF-8?B?${Buffer.from(chunk, 'utf8').toString('base64')}?=`)
    .join(' ');
};

/**
 * Format a mailbox for the SES `FromEmailAddress`: a name with non-ASCII characters is sent as an
 * RFC 2047 encoded-word, and a name with RFC 5322 specials (`,`, `(`, `"`, ...) is quoted.
 */
const formatSesMailbox = (email: string, name?: string): string => {
  if (!name) {
    return email;
  }

  // eslint-disable-next-line no-control-regex
  const isAscii = /^[\u0000-\u007F]*$/.test(name);

  if (!isAscii) {
    return `${encodeDisplayName(name)} <${email}>`;
  }

  const isPlainWords = /^[\w!#$%&'*+/=?^`{|}~-]+(?: [\w!#$%&'*+/=?^`{|}~-]+)*$/.test(name);
  const displayName = isPlainWords
    ? name
    : `"${name.replaceAll('\\', '\\\\').replaceAll('"', '\\"')}"`;

  return `${displayName} <${email}>`;
};

/**
 * `sendFrom` of the i18n email template is either a full mailbox (`Name <addr>` or `addr`), or just
 * a display name, which is combined with the configured address (SES rejects a bare name).
 */
const getFromEmailAddress = (emailAddress?: string, sendFrom?: string): string | undefined => {
  if (!sendFrom) {
    return emailAddress;
  }

  const { email, name } = parseSendFrom(sendFrom, emailAddress ?? '');

  // A bare display name without a configured address cannot form a valid SES sender.
  if (!email) {
    return emailAddress;
  }

  return formatSesMailbox(email, name && unquote(name));
};

export const makeCommand = (
  config: AwsSesConfig,
  emailContent: EmailContent,
  to: string,
  template?: Pick<RenderedEmailTemplate, 'sendFrom' | 'replyTo'>
): SendEmailCommand => {
  const replyToAddress = template?.replyTo
    ? formatSesMailbox(
        template.replyTo.email,
        template.replyTo.name && unquote(template.replyTo.name)
      )
    : undefined;

  return new SendEmailCommand({
    Destination: { ToAddresses: [to] },
    Content: emailContent,
    FromEmailAddress: getFromEmailAddress(config.emailAddress, template?.sendFrom),
    // SES rejects an empty reply-to address, so skip it unless the template renders to a valid address.
    ...(replyToAddress && { ReplyToAddresses: [replyToAddress] }),
    FromEmailAddressIdentityArn: config.emailAddressIdentityArn,
    FeedbackForwardingEmailAddress: config.feedbackForwardingEmailAddress,
    FeedbackForwardingEmailAddressIdentityArn: config.feedbackForwardingEmailAddressIdentityArn,
    ConfigurationSetName: config.configurationSetName,
  });
};
