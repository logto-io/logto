import { CaptchaType } from '@logto/schemas';
import { conditionalArray } from '@silverhand/essentials';

import cap from '@/assets/images/cap.svg?react';
import fCaptcha from '@/assets/images/fcaptcha.svg?react';
import friendlyCaptcha from '@/assets/images/friendly-captcha.svg?react';
import geetest from '@/assets/images/geetest.svg?react';
import recaptchaEnterprise from '@/assets/images/recaptcha.svg?react';
import turnstile from '@/assets/images/turnstile.svg?react';
import { isDevFeaturesEnabled } from '@/consts/env';

import { type CaptchaProviderMetadata } from './types';

const enableCaptchaReadme = `
## Enable CAPTCHA

Remember to enable CAPTCHA bot protection after you have set up the CAPTCHA provider.

Go to the Security page, find the CAPTCHA tab, and switch on the toggle button of "Enable CAPTCHA".
`;

const turnstileReadme = `
# Cloudflare Turnstile

Turnstile is a CAPTCHA service that helps protect your website from spam and abuse. This guide will walk you through the process of setting up Turnstile with Logto.

## Prerequisites

- A Cloudflare account

## Setup

1. Go to the [Cloudflare Dashboard](https://dash.cloudflare.com/login) and select your account.
2. Navigate to **Turnstile** > **Add widget**.
3. Fill out the form with the following details:
   - **Widget name**: Any name you want to give to the widget
   - **Hostname**: Logto's endpoint domain, e.g. https://[tenant-id].logto.app
   - **Widget Mode**: You can leave as default, or choose the one suits you best

## Get the site key and secret key

1. Navigate to a widget you just created, and click **Manage widget**.
2. Scroll down to the bottom and copy the **Site key** and **Secret key**.

${enableCaptchaReadme}
`;

const reCAPTCHAEnterpriseReadme = `
# reCAPTCHA Enterprise

reCAPTCHA Enterprise is a Google service that protects websites from fraud and abuse using advanced bot detection without disrupting user experience. This guide will walk you through the process of setting up reCAPTCHA Enterprise with Logto.

## Prerequisites

- A Google Cloud project

## Setup a reCAPTCHA key

1. Go to the [reCAPTCHA page of Google Cloud Console](https://console.cloud.google.com/security/recaptcha).
2. Click **Create key** button near "reCAPTCHA keys".
3. Fill out the form with the following details:
   - **Display name**: Any name you want to give to the key
   - **Application type**: Website
   - **Domain list**: Add Logto's endpoint domain
4. After creating the key, you will be redirected to the key details page, copy the **ID**.

## Setup an API key

1. Go to the [Credentials page of Google Cloud Console](https://console.cloud.google.com/apis/credentials).
2. Click **Create credentials** button and select **API key**.
3. Copy the API key.
4. Optionally, you can restrict the API key to **reCAPTCHA Enterprise API** to make it more secure.
5. Remember to leave "Application restrictions" to **None** if you don't understand what it is.

## Get project ID

1. Copy the **Project ID** from the [home page of Google Cloud Console](https://console.cloud.google.com/welcome).

${enableCaptchaReadme}
`;

const capReadme = `
# Cap

[Cap](https://capjs.js.org) is an open-source, self-hosted CAPTCHA alternative based on proof-of-work. It has no visual puzzles and doesn't depend on any third-party service, so it works in regions where other CAPTCHA services are unreachable.

## Prerequisites

- A [Cap Standalone](https://capjs.js.org/guide/standalone/) instance that is publicly reachable over HTTPS, since both the sign-in page and Logto need to access it.

## Create a site key

1. Open the dashboard of your Cap Standalone instance and log in with your admin key.
2. Create a new site key. If you restrict CORS origins, add Logto's endpoint domain, e.g. https://[tenant-id].logto.app
3. Copy the **Site key** and **Secret key**. The secret key is only shown once.

## Configure Logto

- **Endpoint**: The URL of your Cap Standalone instance, e.g. https://cap.example.com
- **Site key** and **Secret key**: The values you copied above.

## Security note

Cap's instrumentation challenge evaluates scripts in the browser to detect bots. To support it, the sign-in page allows dynamic JavaScript evaluation (\`'unsafe-eval'\` in the Content Security Policy) while Cap is the CAPTCHA provider.

${enableCaptchaReadme}
`;

const geetestReadme = `
# GeeTest

[GeeTest](https://www.geetest.com) is an adaptive CAPTCHA service with localized challenges, widely used in mainland China.

## Prerequisites

- A GeeTest account with CAPTCHA v4 enabled.

## Get the CAPTCHA ID and key

1. Log in to the [GeeTest dashboard](https://auth.geetest.com/login).
2. Create an application and a CAPTCHA v4 event.
3. Copy the **CAPTCHA ID** and **CAPTCHA key** from the dashboard.

## Configure Logto

- **CAPTCHA ID** and **CAPTCHA key**: The values you copied above.

${enableCaptchaReadme}
`;

const geetestProvider: CaptchaProviderMetadata = {
  name: 'security.captcha_providers.geetest.name',
  type: CaptchaType.Geetest,
  logo: geetest,
  logoDark: geetest,
  description: 'security.captcha_providers.geetest.description',
  readme: geetestReadme,
  requiredFields: [
    {
      field: 'siteKey',
      label: 'security.captcha_details.geetest_captcha_id',
      placeholder: 'security.captcha_details.geetest_captcha_id',
    },
    {
      field: 'secretKey',
      label: 'security.captcha_details.geetest_captcha_key',
      placeholder: 'security.captcha_details.geetest_captcha_key',
    },
  ],
};

const friendlyCaptchaReadme = `
# Friendly Captcha

[Friendly Captcha](https://friendlycaptcha.com) is a privacy-first, GDPR-compliant CAPTCHA service based on proof-of-work without visual puzzles.

## Prerequisites

- A Friendly Captcha account.

## Get the sitekey and API key

1. Log in to the [Friendly Captcha dashboard](https://app.friendlycaptcha.com) and go to **Applications**.
2. Click **+ New Application**, select **v2**, and copy the **Sitekey** (starts with \`FC\`).
3. Open **API Keys** in the dashboard and create an **API key**.

## Configure Logto

- **Site key** and **API key**: The values you copied above.
- **API endpoint**: Keep **Global** unless you use the [dedicated EU endpoint](https://developer.friendlycaptcha.com/docs/v2/guides/eu-endpoint) (Advanced or Enterprise plan). Choose **EU** only after enabling the EU endpoint for this sitekey in the Friendly Captcha dashboard.

${enableCaptchaReadme}
`;

const friendlyCaptchaProvider: CaptchaProviderMetadata = {
  name: 'security.captcha_providers.friendly_captcha.name',
  type: CaptchaType.FriendlyCaptcha,
  logo: friendlyCaptcha,
  logoDark: friendlyCaptcha,
  description: 'security.captcha_providers.friendly_captcha.description',
  readme: friendlyCaptchaReadme,
  requiredFields: [
    {
      field: 'siteKey',
      label: 'security.captcha_details.site_key',
      placeholder: 'security.captcha_details.site_key',
    },
    {
      field: 'secretKey',
      label: 'security.captcha_details.friendly_captcha_api_key',
      placeholder: 'security.captcha_details.friendly_captcha_api_key',
    },
    {
      field: 'apiEndpoint',
      label: 'security.captcha_details.friendly_captcha_api_endpoint',
      placeholder: 'security.captcha_details.friendly_captcha_api_endpoint',
    },
  ],
};

const fCaptchaReadme = `
# FCaptcha

## Set up invisible verification

1. Follow the [FCaptcha quickstart](https://docs.webdecoy.com/fcaptcha/quickstart/) to self-host a dedicated instance for Logto. Use an HTTPS endpoint reachable from both Logto and the sign-in page.
2. Set \`FCAPTCHA_VERIFY_SECRET\` to a separate secret from the signing key (\`FCAPTCHA_SECRET\`).
3. Set \`FCAPTCHA_ALLOWED_HOSTNAMES\` to your Logto sign-in hostname, e.g. \`auth.example.com\`, and \`FCAPTCHA_SITE_KEYS\` to a public site key, e.g. \`logto\`.

## Configure Logto

- **FCaptcha endpoint**: The instance base URL, including any path prefix, e.g. https://example.com/fcaptcha
- **Site key**: The site key you set above.
- **Secret key**: The value of \`FCAPTCHA_VERIFY_SECRET\`, not the signing key.

${enableCaptchaReadme}
`;

const fCaptchaProvider: CaptchaProviderMetadata = {
  name: 'security.captcha_providers.fcaptcha.name',
  type: CaptchaType.FCaptcha,
  logo: fCaptcha,
  logoDark: fCaptcha,
  description: 'security.captcha_providers.fcaptcha.description',
  readme: fCaptchaReadme,
  requiredFields: [
    {
      field: 'endpoint',
      label: 'security.captcha_details.fcaptcha_endpoint',
      placeholder: 'security.captcha_details.fcaptcha_endpoint_placeholder',
    },
    {
      field: 'siteKey',
      label: 'security.captcha_details.site_key',
      placeholder: 'security.captcha_details.site_key',
    },
    {
      field: 'secretKey',
      label: 'security.captcha_details.secret_key',
      placeholder: 'security.captcha_details.secret_key',
    },
  ],
};

export const captchaProviders: CaptchaProviderMetadata[] = [
  {
    name: 'security.captcha_providers.recaptcha_enterprise.name',
    type: CaptchaType.RecaptchaEnterprise,
    logo: recaptchaEnterprise,
    logoDark: recaptchaEnterprise,
    description: 'security.captcha_providers.recaptcha_enterprise.description',
    readme: reCAPTCHAEnterpriseReadme,
    requiredFields: [
      {
        field: 'mode',
        label: 'security.captcha_details.mode',
        placeholder: 'security.captcha_details.mode',
      },
      {
        field: 'siteKey',
        label: 'security.captcha_details.recaptcha_key_id',
        placeholder: 'security.captcha_details.recaptcha_key_id',
      },
      {
        field: 'secretKey',
        label: 'security.captcha_details.recaptcha_api_key',
        placeholder: 'security.captcha_details.recaptcha_api_key',
      },
      {
        field: 'projectId',
        label: 'security.captcha_details.project_id',
        placeholder: 'security.captcha_details.project_id',
      },
      {
        field: 'domain',
        label: 'security.captcha_details.domain',
        placeholder: 'security.captcha_details.domain_placeholder',
        isOptional: true,
      },
      {
        field: 'scoreThreshold',
        label: 'security.captcha_details.score_threshold',
        placeholder: 'security.captcha_details.score_threshold',
        isOptional: true,
      },
    ],
  },
  {
    name: 'security.captcha_providers.turnstile.name',
    type: CaptchaType.Turnstile,
    logo: turnstile,
    logoDark: turnstile,
    description: 'security.captcha_providers.turnstile.description',
    readme: turnstileReadme,
    requiredFields: [
      {
        field: 'siteKey',
        label: 'security.captcha_details.site_key',
        placeholder: 'security.captcha_details.site_key',
      },
      {
        field: 'secretKey',
        label: 'security.captcha_details.secret_key',
        placeholder: 'security.captcha_details.secret_key',
      },
    ],
  },
  {
    name: 'security.captcha_providers.cap.name',
    type: CaptchaType.Cap,
    logo: cap,
    logoDark: cap,
    description: 'security.captcha_providers.cap.description',
    readme: capReadme,
    requiredFields: [
      {
        field: 'endpoint',
        label: 'security.captcha_details.cap_endpoint',
        placeholder: 'security.captcha_details.cap_endpoint_placeholder',
      },
      {
        field: 'siteKey',
        label: 'security.captcha_details.site_key',
        placeholder: 'security.captcha_details.site_key',
      },
      {
        field: 'secretKey',
        label: 'security.captcha_details.secret_key',
        placeholder: 'security.captcha_details.secret_key',
      },
    ],
  },
  geetestProvider,
  friendlyCaptchaProvider,
  // FCaptcha integration
  ...conditionalArray(isDevFeaturesEnabled && fCaptchaProvider),
];
