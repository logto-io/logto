---
"@logto/console": patch
---

fix Console pages overflowing horizontally in narrow windows

At a window width of 768 px, buttons and form controls near the right edge were cut off until you scrolled sideways. Page content now fits, and table toolbars, audit log filters, and webhook event lists wrap when space is limited.
