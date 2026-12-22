---
"@logto/console": minor
---

warn admins when a social connector allows email sync

Console shows the warning below **Disable email sync** whenever the switch is unchecked, including on existing connectors and drafts with no saved choice. Verify that the provider checks email ownership before allowing Logto to use the address for account matching.
