---
"@logto/core": minor
"@logto/schemas": minor
"@logto/console": minor
"@logto/experience": minor
"@logto/phrases": minor
---

support FCaptcha as a self-hosted CAPTCHA provider

[FCaptcha](https://docs.webdecoy.com/fcaptcha/quickstart/) checks for bots in the background without asking users to solve a visual puzzle.

In Console > Security > CAPTCHA, select FCaptcha, enter your instance endpoint, site key, and verification secret, then enable CAPTCHA. You can also configure the provider through `PUT /api/captcha-provider` with `type: "FCaptcha"`.
