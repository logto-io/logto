import { z } from 'zod';

/**
 * @doc https://nodemailer.com/smtp/
 */

/**
 * UsageType here is used to specify the use case of the template, can be either
 * 'Register', 'SignIn', 'ForgotPassword', 'Generic'.
 */
const requiredTemplateUsageTypes = ['Register', 'SignIn', 'ForgotPassword', 'Generic'];

export enum ContextType {
  Text = 'text/plain',
  Html = 'text/html',
}

const templateGuard = z.object({
  usageType: z.string(),
  contentType: z.nativeEnum(ContextType),
  subject: z.string(),
  content: z.string(), // With variable {{code}}, support HTML
});

/**
 * Auth Options
 * See https://nodemailer.com/smtp/#authentication and https://nodemailer.com/smtp/oauth2/.
 */
/**
 * `user` and `pass` are optional so that SMTP relays which authorize by source
 * (e.g. IP/VLAN) — and therefore don't take credentials — still validate after
 * the route layer's `cleanDeep` strips empty-string values from the config.
 * Nodemailer treats absent `user`/`pass` as "skip auth".
 *
 * `.strict()` is required: with both fields optional this guard would otherwise
 * swallow oauth2 auth payloads in the `authGuard` union (which only differ by
 * their extra keys), silently stripping `privateKey` / `clientId` / etc.
 */
const loginAuthGuard = z
  .object({
    user: z.string().optional(),
    pass: z.string().optional(),
    type: z.enum(['login', 'Login', 'LOGIN']).optional(),
  })
  .strict();

const oauth2AuthWithKeyGuard = z.object({
  type: z.enum(['oauth2', 'OAuth2', 'OAUTH2']).optional(),
  user: z.string(),
  privateKey: z.string().or(z.object({ key: z.string(), passphrase: z.string() })),
  serviceClient: z.string(),
});

const oauth2AuthWithTokenGuard = z.object({
  type: z.enum(['oauth2', 'OAuth2', 'OAUTH2']).optional(),
  user: z.string(),
  // Login auth with undeclared keys fails the strict login guard and lands here. Without a `type`,
  // nodemailer still treats it as login auth, so it needs the password.
  pass: z.string().optional(),
  clientId: z.string().optional(),
  clientSecret: z.string().optional(),
  refreshToken: z.string().optional(),
  accessToken: z.string().optional(),
  expires: z.number().optional(), // Optional Access Token expire time in ms.
  accessUrl: z.string().optional(),
});

const authGuard = loginAuthGuard.or(oauth2AuthWithKeyGuard).or(oauth2AuthWithTokenGuard);

/**
 * Debug Options
 * See https://nodemailer.com/smtp/#debug-options.
 */
const debuggingGuardObject = {
  logger: z.boolean().optional(),
  debug: z.boolean().optional(),
};

/**
 * Security Options
 * See https://nodemailer.com/smtp/#security-options.
 */
const securityGuardObject = {
  disableFileAccess: z.boolean().optional(),
  disableUrlAccess: z.boolean().optional(),
};

export const smtpConfigGuard = z.object({
  host: z.string(),
  port: z.number(),
  auth: authGuard.optional(),
  fromEmail: z.string(),
  replyTo: z.string().optional(),
  templates: z.array(templateGuard).refine(
    (templates) =>
      requiredTemplateUsageTypes.every((requiredType) =>
        templates.map((template) => template.usageType).includes(requiredType)
      ),
    (templates) => ({
      message: `Template with UsageType (${requiredTemplateUsageTypes
        .filter(
          (requiredType) => !templates.map((template) => template.usageType).includes(requiredType)
        )
        .join(', ')}) should be provided!`,
    })
  ),
  ...debuggingGuardObject,
  ...securityGuardObject,
  /**
   * Connection Options
   * See https://nodemailer.com/smtp/#connection-options.
   */
  name: z.string().optional(),
  localAddress: z.string().optional(),
  connectionTimeout: z
    .number()
    .optional()
    .default(2 * 60 * 1000), // In ms, default is 2 mins.
  greetingTimeout: z
    .number()
    .optional()
    .default(30 * 1000), // In ms, default is 30 seconds.
  socketTimeout: z
    .number()
    .optional()
    .default(10 * 60 * 1000), // In ms, default is 10 mins.
  dnsTimeout: z
    .number()
    .optional()
    .default(30 * 1000), // In ms, default is 30 seconds.
  /**
   * TLS Options
   */
  // No default: when this is unset, nodemailer uses implicit TLS on port 465.
  secure: z.boolean().optional(),
  // See https://nodejs.org/api/tls.html#new-tlstlssocketsocket-options and https://nodemailer.com/smtp/#tls-options for more information.
  tls: z
    .union([z.object({}).catchall(z.unknown()), z.object({})])
    // `path` would make `tls.connect` use a local socket in place of the declared host and port.
    .transform(({ path, ...rest }: Record<string, unknown>) => rest)
    .optional()
    .default({}),
  servername: z.string().optional(),
  ignoreTLS: z.boolean().optional(),
  requireTLS: z.boolean().optional(),
  customHeaders: z.record(z.string().or(z.string().array())).optional(),
  /**
   * DKIM Options
   * See https://nodemailer.com/dkim/.
   */
  dkim: z
    .object({
      domainName: z.string(),
      keySelector: z.string(),
      privateKey: z.string(),
    })
    .optional(),
});

export type SmtpConfig = z.infer<typeof smtpConfigGuard>;
