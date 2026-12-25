---
"@logto/experience": patch
"@logto/account": patch
---

fix the default country calling code of the phone number input for Arabic, Czech and Swedish

Arabic defaulted to Argentina (+54), Czech to the United States (+1) and Swedish to El Salvador (+503). They now default to Egypt (+20), Czechia (+420) and Sweden (+46). A region in the language tag, such as `es-MX`, still takes precedence.
