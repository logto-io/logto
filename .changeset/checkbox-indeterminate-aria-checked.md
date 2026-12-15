---
"@logto/console": patch
---

expose `aria-checked="mixed"` for indeterminate checkboxes

Previously, partially selected checkboxes (such as API resource checkboxes in the role permission picker) rendered the indeterminate indicator while still reporting `aria-checked="false"` in the accessibility tree.
