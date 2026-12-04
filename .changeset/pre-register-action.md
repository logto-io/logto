---
"@logto/core": minor
"@logto/schemas": minor
"@logto/console": minor
"@logto/experience": minor
"@logto/phrases": minor
---

add the pre-register action to allow or deny a registration before the user is created

The new `action.preRegister` action runs a script right before Logto creates a user through the Experience API, covering verification code, username and password, first social or enterprise SSO sign-up, and one-time token registrations. The script receives the interaction's verification types, the final user profile, the application ID, and the request IP and user agent, but never the password. Returning `{ action: 'deny', message? }` stops the registration with `action.registration_denied` (422), and the Experience app shows the optional message to the end user. A script error or timeout fails the registration under the default `block` error policy and lets it continue under `allow`.

Configure it from the Actions page in Console or with the `/api/configs/actions/action.preRegister` Management API.
