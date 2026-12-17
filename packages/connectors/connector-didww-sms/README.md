# DIDWW SMS connector

Use a DIDWW HTTP OUT trunk to send verification codes from Logto. Logto generates and verifies the codes. DIDWW sends the SMS. This connector does not handle replies, delivery callbacks or voice calls.

This connector is in development. You need a Logto deployment that includes the connector and has development features enabled.

## Prepare DIDWW

1. In the DIDWW User Panel, open **SMS > SMS Trunks**. Select an existing HTTP OUT trunk or [create one](https://doc.didww.com/sms/sms-trunks/http-out/how-to-guides/create-http-out-trunk.html). Allow outbound HTTPS from the Logto server to `sms-out.didww.com`. If you restrict **Allowed IP addresses**, include the public IP addresses that Logto uses for outbound requests, not the IP of the browser running the Console.
2. Open **SMS > Sender ID Verifications**. Verification codes are application-to-person (A2P) traffic. Make sure an [active verification](https://doc.didww.com/sms/sender-id-verifications/index.html) covers your sender, destination countries and use case and is associated with this trunk.
3. Back in **SMS Trunks**, select the key icon under **Credentials**. Use the trunk credentials, not your DIDWW account password or an API key.

## Configure Logto

In the Logto Console, open **Connectors > Email and SMS connectors**, choose **Set up SMS connector**, then select **DIDWW**. If the tenant already uses an SMS provider, test in a separate tenant before changing it.

| Field | Value |
| --- | --- |
| Trunk username | Use the HTTP OUT trunk username. It must not be blank or contain colons or line breaks. |
| Trunk password | Password from the same trunk. Enter it only in this confidential field. |
| Sender ID | For a specific approved sender, enter a DID with country code (7–15 digits, no leading zero or `+`) or a verified name (2–11 ASCII letters or digits, including at least one letter). |
| Campaign ID | To let DIDWW select the sender, enter the Campaign ID UUID from the verification details, not the short reference ID. |
| Templates | Keep the defaults or supply a JSON array as shown below. |

Fill in **either Sender ID or Campaign ID**, never both. Leave the other field empty.

### Templates

A `Generic` template is required for Console tests and serves as the fallback for missing usage types. Every template must have nonblank `content`. Include `{{code}}` in each message so Logto can insert the code. For example, to customize sign-in only:

```json
[
  { "usageType": "Generic", "content": "Your verification code is {{code}}." },
  { "usageType": "SignIn", "content": "Use {{code}} to sign in." }
]
```

## Test and enable sign-in

Test messages are real SMS. [DIDWW bills per fragment](https://doc.didww.com/sms/sms-trunks/technical-data/sms-encoding-reference.html#fragment-billing), so long messages or changes in character encoding can increase cost.

1. Under **Test connection** during setup (or **Test** on a saved connector), enter your own mobile number with country code, without spaces or punctuation other than an optional leading `+`. Select **Send** once. The test uses the current form values, even before you save them.
2. **Test message sent** means DIDWW accepted the request for processing. Check your phone for the `Generic` message with the fixed test value `000000` in place of `{{code}}`.
3. Save the connector. To offer SMS sign-in, open **Sign-in experience > Sign-up and sign-in**, enable phone number sign-in with a verification code and save. An actual sign-in requests a new, separately billable SMS using the saved configuration. The Console test code is not a sign-in code.

## Troubleshooting

- **Invalid configuration:** Check the trunk username and fill in exactly one sender field. Make sure the templates are valid JSON, include `Generic` and have nonblank content for every entry.
- **401 or 403:** Check the trunk credentials and Logto's public outbound IP addresses. If the credentials were regenerated, update both fields.
- **429:** Reduce the request rate before trying again.
- **Timeout, network error or unexpected response:** Acceptance may be unknown. The connector waits up to five seconds and does not retry or follow redirects. Check the [outbound logs](https://doc.didww.com/logs-analytics/sms-logs/outbound-logs.html) before sending again to avoid duplicates.
- **Accepted but not received:** In **Logs & Analytics > SMS Logs > Outbound**, find the request by time and trunk. Review **Status** and **Reason**, then check the destination country and sender verification. The log shows processing, not final handset delivery.
