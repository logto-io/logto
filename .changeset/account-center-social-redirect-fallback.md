---
"@logto/account": patch
---

add `localStorage` fallback for social linking callbacks when `sessionStorage` is lost

Mobile and in-app browsers may open social OAuth callbacks (such as QQ authorization) in a new tab or WebView, losing `sessionStorage` and causing Account Center social linking to fail with a "Session not found" error. Account Center now stores a short-lived, one-time `localStorage` fallback bundle alongside `sessionStorage` before redirecting to the social provider and restores the pending verification and return parameters on callback when `sessionStorage` is empty.
