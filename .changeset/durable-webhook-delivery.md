---
"@logto/core": minor
"@logto/console": minor
"@logto/phrases": patch
"@logto/schemas": patch
---

add durable webhook delivery with up to 24 hours of retries and manual redelivery

Once queued, deliveries survive Logto restarts. The Console shows the last 48 hours of delivery history, and you can redeliver permanently failed deliveries from the Console or the Management API. Retries and redeliveries keep the same delivery ID for deduplication.
