---
"@logto/experience": patch
---

avoid rendering or running redundant CAPTCHA challenges on password-first sign-in and continue flows

- Stop rendering the CAPTCHA widget on the identifier sign-in screen when all configured sign-in methods route to the password screen first, so users do not solve a visible widget (such as Cap or Friendly Captcha) only for it to be discarded on navigation.
- Skip executing CAPTCHA when sending a verification code during the continue flow, where the existing interaction is reused and no CAPTCHA token is submitted.
