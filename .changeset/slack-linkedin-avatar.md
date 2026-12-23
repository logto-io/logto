---
"@logto/connector-slack": patch
"@logto/connector-linkedin": patch
---

return the profile picture as `avatar` in the social user info

Users who sign up with Slack or LinkedIn now get their profile picture as their Logto avatar. Previously the picture was returned under a different key and dropped.
