---
"@logto/console": patch
"@logto/experience": patch
"@logto/phrases-experience": patch
---

fix the word order of the single sign-on prompt on the sign-in and registration pages in Japanese and other languages

Both pages now use the full sentence phrase `description.use_single_sign_on` instead of combining `description.use` and `action.single_sign_on`. Tenants that customized `description.use` or `action.single_sign_on` for this prompt will need to customize `description.use_single_sign_on` instead (other buttons and titles continue to use `action.single_sign_on`). Custom (non-built-in) languages will display the English sentence until `description.use_single_sign_on` is translated.
