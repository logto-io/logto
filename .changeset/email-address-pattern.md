---
"@logto/core-kit": patch
---

tighten `emailRegEx` to accept exactly one `@` and non-empty domain labels

The pattern no longer matches an address that has more than one `@`, contains a control character or any of `"`, `(`, `)`, `,`, `:`, `;`, `<`, `>`, `[`, `\` or `]`, or has an empty domain label or a trailing dot. For example, `a@b@c.com`, `a@b.com,c@d.com`, `"a"@b.com`, `a@[1.2.3.4]`, `a@b..com` and `a@b.com.` are now rejected.
