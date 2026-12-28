---
"@logto/console": minor
"@logto/core": minor
---

show each application's favicon or logo in the Applications list

In **My apps** and **Third-party apps**, the Console uses the application's saved favicon or logo and falls back to the app type icon when no image is available.

To retrieve these image URLs through the Management API, pass `includeBranding=true` and either `page` or `page_size` to `GET /api/applications`. The response stays unchanged when you omit `includeBranding`.
