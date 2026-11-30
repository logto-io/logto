---
"@logto/core-kit": patch
---

reject a password longer than the policy maximum without running the other password policy checks

A too-long password now gets only the length and character type issues, without the pwned, repetition, sequence, words and user information checks.
