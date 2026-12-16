---
"@logto/experience": patch
---

reset social and enterprise SSO sign-in button loading state when a native sign-in sheet is dismissed or the page returns

On iOS and macOS Safari, tapping "Continue with Apple" opens Apple's native sign-in sheet over the current page without navigating away. Dismissing the sheet without signing in, or returning to the sign-in page from the browser's back-forward cache, previously left the button spinning and the page unresponsive until reloaded. The loading state now clears so the user can retry or choose another sign-in method.
