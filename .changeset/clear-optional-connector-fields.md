---
"@logto/console": patch
---

fix optional connector fields keeping their old value after being cleared

Clearing an optional text field on an email or SMS connector, or an optional number field on any connector, and saving the changes in Console now removes the value from the connector config.
