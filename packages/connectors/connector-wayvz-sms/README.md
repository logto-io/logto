# WAYVZ SMS connector

Use the [WAYVZ SMS API](https://api.wayvzgroup.com/docs) to send verification codes from Logto. Logto generates and verifies the codes. WAYVZ sends the SMS. This connector does not handle replies or delivery reports.

Make sure your Logto deployment includes the WAYVZ SMS connector. Once installed, it appears in the Console by default.

## Prepare WAYVZ

1. Sign in to your WAYVZ account and create an API key. Keys that start with `sk_live_` send real messages. Keys that start with `sk_test_` use the sandbox: the API accepts the request and answers as usual, but nothing is delivered or charged.
2. Make sure your sender is approved on the account for the countries you send to. Some countries only accept a registered sender name or number.
3. Allow outbound HTTPS from the Logto server to `api.wayvzgroup.com`.

## Configure Logto

In the Logto Console, open **Connectors > Email and SMS connectors**, choose **Set up SMS connector**, then select **WAYVZ SMS**. If the tenant already uses an SMS provider, test in a separate tenant before changing it.

| Field | Value |
| --- | --- |
| API key | Your WAYVZ API key. Enter it only in this confidential field. |
| Sender | A sender name of up to 11 ASCII characters, or a number of up to 15 digits (a leading `+` is removed). |
| Templates | Keep the defaults or supply a JSON array as shown below. |

### Templates

A `Generic` template is required for Console tests and serves as the fallback for missing usage types. Every template must have nonblank `content`. Include `{{code}}` in each message so Logto can insert the code. For example, to customize sign-in only:

```json
[
  { "usageType": "Generic", "content": "Your verification code is {{code}}." },
  { "usageType": "SignIn", "content": "Use {{code}} to sign in." }
]
```

WAYVZ picks the encoding from the text, so messages in any language can be sent. Text outside the GSM-7 character set, such as Arabic or Chinese, uses more message parts.

## Test and enable sign-in

With a `sk_live_` key, test messages are real SMS and are billed. Use a `sk_test_` key first to check the setup without sending anything.

1. Under **Test connection** during setup (or **Test** on a saved connector), enter a mobile number with country code, without spaces or punctuation other than an optional leading `+`. Select **Send** once. The test uses the current form values, even before you save them.
2. **Test message sent** means WAYVZ accepted the request. With a live key, check your phone for the `Generic` message with the fixed test value `000000` in place of `{{code}}`.
3. Save the connector. To offer SMS sign-in, open **Sign-in experience > Sign-up and sign-in**, enable phone number sign-in with a verification code and save.

## Troubleshooting

- **Invalid configuration:** Check the API key and the sender. Make sure the templates are valid JSON, include `Generic` and have nonblank content for every entry.
- **401 or 403:** Check the API key. A revoked or mistyped key is refused.
- **429:** Reduce the request rate before trying again.
- **Rejected:** WAYVZ accepted the request but refused the message, for example because the number is not valid or no route is available. The error includes the WAYVZ status name.
- **Other errors:** The error includes the WAYVZ error code and request ID. Quote the request ID when you contact WAYVZ support.
- **Timeout, network error or unexpected response:** Acceptance may be unknown. The connector waits up to ten seconds and does not retry or follow redirects. Check the message log in your WAYVZ account before sending again to avoid duplicates.
