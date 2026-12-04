---
"@logto/core": minor
"@logto/console": minor
"@logto/phrases": patch
"@logto/schemas": patch
---

deliver webhooks through a durable queue with 24-hour retries and manual redelivery

Webhook events are now stored in Postgres before they are sent, so pending deliveries survive restarts, deploys, and crashes, and every Logto instance shares the work. Delivery is at least once: receivers may get the same event more than once, or out of order after a retry, and should deduplicate on `deliveryId`.

- **Retries**: a failed delivery is retried with exponential backoff from 10 seconds up to 4 hours, for up to 24 hours (about 12 attempts). Network errors, timeouts, `408`, `429`, and `5xx` responses are retried, and `Retry-After` is honored up to 4 hours. Other `4xx` responses fail at once. The deprecated per-hook `config.retries` setting no longer has any effect. Each delivery keeps one log entry, which now records `attempts` and, while a retry is pending, `nextAttemptAt`.
- **Protection**: each instance runs at most 5 deliveries per webhook, 20 per tenant, and 100 in total at once, and a webhook that fails 5 times in a row is paused and probed with growing gaps until it recovers, so a slow or failing endpoint does not delay other webhooks or tenants. Up to 10,000 waiting deliveries per webhook and 50,000 per tenant are kept; events beyond that are logged as failed and can be redelivered.
- **Manual redelivery**: `POST /api/hooks/{id}/recent-logs/{logId}/redeliver` queues a permanently failed delivery again with the same `deliveryId`, signed with the webhook's current signing key, and returns `202` with the new log entry's ID, which links back to the original through `redeliveredFrom`. It returns `409` while a delivery of the same event is still in progress.
- **Console**: a webhook's Recent requests tab now covers 48 hours, shows deliveries waiting for a retry as Retrying with their attempt count, and offers Redeliver on permanently failed requests. The log details page shows the attempts, the next attempt time, and the original request of a redelivery. `GET /api/hooks/{id}/recent-logs` also defaults to the last 48 hours, and the webhook success rate no longer counts deliveries that are still retrying.
