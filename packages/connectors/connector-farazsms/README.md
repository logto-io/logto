# Faraz SMS connector

The official Logto connector for [Faraz SMS](https://farazsms.com/), an Iranian SMS gateway for OTP and transactional messages.

**Table of contents**

- [Faraz SMS connector](#faraz-sms-connector)
  - [Register account](#register-account)
  - [Get API credentials](#get-api-credentials)
  - [Create OTP patterns](#create-otp-patterns)
  - [Compose the connector JSON](#compose-the-connector-json)
    - [Templates](#templates)
    - [Test Faraz SMS connector](#test-faraz-sms-connector)
    - [Config types](#config-types)
  - [Reference](#reference)

## Register account

Create an account at [Faraz SMS](https://farazsms.com/). (Jump to the next step if you already have one.)

## Get API credentials

1. Sign in to the Faraz SMS panel.
2. Open the web-service section and create an access key.
3. Copy the **API key**. Requests authenticate with the `Api-Key` header.
4. Copy the **line number** you will send from. OTP patterns should use a service line so messages reach numbers that blocked advertising SMS.

## Create OTP patterns

Pattern send is the recommended path for Logto verification codes.

1. Create a pattern in the Faraz SMS panel for each use case (sign-in, register, forgot password, and generic).
2. Include a variable such as `%code%` (or another name you choose) where the verification code should appear.
3. Wait until the pattern is approved, then copy its pattern code.

If a template has no `patternCode`, the connector sends the `content` text through the simple SMS API.

## Compose the connector JSON

Fill out the `apiKey` and `lineNumber` fields with your Faraz SMS credentials.

You can add multiple SMS connector templates for different cases. Here is an example of adding a single template:

- Fill out the `usageType` field with either `Register`, `SignIn`, `ForgotPassword` or `Generic` for different use cases. In order to enable full user flows, templates with usageType `Register`, `SignIn`, `ForgotPassword` and `Generic` are required.
- Fill out `patternCode` with the approved Faraz SMS pattern code to send OTP through `POST /ws/v1/sms/pattern`.
- Fill out `codeVariable` with the pattern variable name. It defaults to `code`.
- Fill out `content` with arbitrary string-typed contents for simple SMS fallback. Leave the `{{code}}` placeholder for the random verification code.

Phone numbers are normalized to the Iranian local format `09xxxxxxxxx`. A leading `+98`, `98`, or `0098` is converted automatically.

### Test Faraz SMS connector

You can enter a phone number and click on "Send" to see whether the settings work before "Save and Done".

That's it. Don't forget to [Enable connector in sign-in experience](https://docs.logto.io/docs/recipes/configure-connectors/sms-connector/enable-SMS-sign-in/).

### Config types

| Name       | Type        |
| ---------- | ----------- |
| apiKey     | string      |
| lineNumber | string      |
| templates  | Templates[] |

| Template Properties | Type        | Enum values                                             |
| ------------------- | ----------- | ------------------------------------------------------- |
| usageType           | enum string | 'Register' \| 'SignIn' \| 'ForgotPassword' \| 'Generic' |
| patternCode         | string      | N/A (optional; enables pattern OTP send)                |
| codeVariable        | string      | N/A (optional; defaults to `code`)                      |
| content             | string      | N/A (required when `patternCode` is omitted)            |

## Reference

- [Faraz SMS website](https://farazsms.com)
- [Faraz SMS API documentation](https://docs.farazsms.com)
