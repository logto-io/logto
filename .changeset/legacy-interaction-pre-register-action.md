---
"@logto/core": patch
---

refuse legacy interaction API registration while the pre-register action is enabled

The pre-register action runs only in the Experience API. While it is enabled, legacy `/api/interaction` registration, including single sign-on registration, now responds with `action.registration_denied` (422) and creates no user. Apps that rely on the pre-register action must register users through the Experience API.
