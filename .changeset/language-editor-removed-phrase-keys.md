---
"@logto/console": patch
---

fix the language editor failing to save when stored custom phrases contain keys that Logto has removed

After an upgrade removed or renamed a phrase key, saving any change to a language that had a custom value for that key failed with an "Invalid data schemas" error, and the editor did not list the key, so it could not be cleared. The editor now drops these keys on save and keeps all other custom phrases.
