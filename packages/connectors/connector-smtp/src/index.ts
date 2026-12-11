import { assert, conditional, trySafe } from '@silverhand/essentials';

import type {
  GetConnectorConfig,
  CreateConnector,
  EmailConnector,
  SendMessageFunction,
  SendMessagePayload,
  GetI18nEmailTemplate,
  EmailTemplateDetails,
} from '@logto/connector-kit';
import {
  ConnectorError,
  ConnectorErrorCodes,
  validateConfig,
  ConnectorType,
  formatMailbox,
  optionalMailboxListGuard,
  parseSendFrom,
  renderedEmailTemplateGuard,
  renderTemplate,
  getConfigTemplateByType,
} from '@logto/connector-kit';
import nodemailer from 'nodemailer';
import type Mail from 'nodemailer/lib/mailer';
import type SMTPTransport from 'nodemailer/lib/smtp-transport';

import { defaultMetadata } from './constant.js';
import { ContextType, type SmtpConfig, smtpConfigGuard } from './types.js';

const renderedSmtpTemplateGuard = renderedEmailTemplateGuard.extend({
  replyTo: optionalMailboxListGuard,
});

const buildMailOptions = (
  config: SmtpConfig,
  template: Pick<EmailTemplateDetails, 'subject' | 'content'> & Partial<EmailTemplateDetails>,
  payload: SendMessagePayload,
  to: string
): Mail.Options => {
  const { subject, content, contentType, sendFrom, replyTo } = renderTemplate(
    template,
    payload,
    renderedSmtpTemplateGuard
  );
  const from = sendFrom
    ? parseSendFrom(sendFrom, config.fromEmail, undefined, { loose: true })
    : undefined;

  return {
    to,
    replyTo: replyTo ?? config.replyTo,
    from: from ? formatMailbox(from.email, from.name) : config.fromEmail,
    subject,
    [contentType === ContextType.Text ? 'text' : 'html']: content,
    ...conditional(
      config.customHeaders &&
        Object.entries(config.customHeaders).length > 0 && {
          headers: config.customHeaders,
        }
    ),
  };
};

const sendMessage =
  (
    getConfig: GetConnectorConfig,
    getI18nEmailTemplate?: GetI18nEmailTemplate
  ): SendMessageFunction =>
  async (data, inputConfig) => {
    const { to, type, payload } = data;
    const config = inputConfig ?? (await getConfig(defaultMetadata.id));
    validateConfig(config, smtpConfigGuard);

    const customTemplate = await trySafe(async () => getI18nEmailTemplate?.(type, payload.locale));
    const template = customTemplate ?? getConfigTemplateByType(type, config);

    assert(
      template,
      new ConnectorError(
        ConnectorErrorCodes.TemplateNotFound,
        `Template not found for type: ${type}`
      )
    );

    // Nodemailer chooses its transport and connection behavior from every key it receives, so it
    // only gets the options the guard declares.
    // eslint-disable-next-line no-restricted-syntax -- nodemailer's `AuthenticationTypeLogin` types `user`/`pass` as required strings, but at runtime it treats them as optional (skipping auth when absent). Our schema widens these to support relays that authorize by source.
    const configOptions = smtpConfigGuard.parse(config) as SMTPTransport.Options;
    const transporter = nodemailer.createTransport(configOptions);
    const mailOptions = buildMailOptions(
      config,
      customTemplate ?? {
        subject: template.subject,
        content: template.content,
        contentType: template.contentType,
      },
      payload,
      to
    );

    try {
      return await transporter.sendMail(mailOptions);
    } catch (error: unknown) {
      throw new ConnectorError(
        ConnectorErrorCodes.General,
        error instanceof Error ? error.message : ''
      );
    }
  };

const createSmtpConnector: CreateConnector<EmailConnector> = async ({
  getConfig,
  getI18nEmailTemplate,
}) => {
  return {
    metadata: defaultMetadata,
    type: ConnectorType.Email,
    configGuard: smtpConfigGuard,
    sendMessage: sendMessage(getConfig, getI18nEmailTemplate),
  };
};

export default createSmtpConnector;
