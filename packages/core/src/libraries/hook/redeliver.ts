import { hook, hookEventGuard, LogResult, Logs } from '@logto/schemas';
import { generateStandardId } from '@logto/shared';
import { UniqueIntegrityConstraintViolationError } from '@silverhand/slonik';
import { z } from 'zod';

import RequestError from '#src/errors/RequestError/index.js';
import { type CoreJobQueue } from '#src/job-queue/index.js';
import {
  serializeWebhookRedeliveryJobPayload,
  webhookJobType,
  webhookMaxWaitingRowsPerHook,
  webhookMaxWaitingRowsPerTenant,
} from '#src/job-queue/webhook-handler.js';
import { LogEntry } from '#src/middleware/koa-audit-log.js';
import type Queries from '#src/tenants/Queries.js';
import assertThat from '#src/utils/assert-that.js';

const redeliverableHookRequestGuard = z.object({
  body: z
    .object({
      event: hookEventGuard,
      deliveryId: z.string().min(1).optional(),
    })
    .passthrough(),
});

type CreateRedeliverHookLogInput = {
  findHookById: Queries['hooks']['findHookById'];
  findLogById: Queries['logs']['findLogById'];
  enqueueJobWithLog: Queries['jobs']['enqueueJobWithLog'];
  countJobsByGroup: Queries['jobs']['countJobsByGroup'];
  countJobsByType: Queries['jobs']['countJobsByType'];
  queue: Pick<CoreJobQueue, 'tryReserveWaitingRow' | 'wake'>;
  waitingRowCaps?: {
    perHook: number;
    perTenant: number;
  };
};

/**
 * Create the manual redelivery handler that validates a permanently failed webhook log and
 * re-enqueues it while preserving the original `deliveryId` for receiver deduplication.
 */
export const createRedeliverHookLog =
  ({
    findHookById,
    findLogById,
    enqueueJobWithLog,
    countJobsByGroup,
    countJobsByType,
    queue,
    waitingRowCaps,
  }: CreateRedeliverHookLogInput) =>
  async (hookId: string, logId: string): Promise<{ logId: string }> => {
    const caps = waitingRowCaps ?? {
      perHook: webhookMaxWaitingRowsPerHook,
      perTenant: webhookMaxWaitingRowsPerTenant,
    };
    const hookRecord = await findHookById(hookId);
    assertThat(hookRecord.enabled, new RequestError({ code: 'hook.disabled', status: 422 }));

    const log = await findLogById(logId);
    assertThat(
      log.payloadHookId === hookId && log.key.startsWith(`${hook.Type.TriggerHook}.`),
      new RequestError({
        code: 'entity.not_exists_with_id',
        name: Logs.table,
        id: logId,
        status: 404,
      })
    );
    assertThat(
      log.payload.result === LogResult.Error && log.payload.nextAttemptAt === undefined,
      new RequestError({ code: 'hook.log_not_permanently_failed', status: 422 })
    );

    const parsedRequest = redeliverableHookRequestGuard.safeParse(log.payload.hookRequest);
    assertThat(
      parsedRequest.success,
      new RequestError({ code: 'hook.invalid_log_payload', status: 422 })
    );

    const { body } = parsedRequest.data;
    const deliveryId = body.deliveryId ?? log.id;
    const rawBody = JSON.stringify(body);
    const newLogId = generateStandardId();

    const reservation = await queue.tryReserveWaitingRow({
      tenantId: hookRecord.tenantId,
      type: webhookJobType,
      groupKey: hookId,
      maxWaitingRowsPerGroup: caps.perHook,
      maxWaitingRowsPerTenant: caps.perTenant,
      countByGroup: async (limit) => countJobsByGroup(webhookJobType, hookId, limit),
      countByType: async (limit) => countJobsByType(webhookJobType, limit),
    });

    assertThat(
      reservation.allowed,
      new RequestError({ code: 'request.rate_limited', status: 429 })
    );

    try {
      const pendingLog = new LogEntry(`TriggerHook.${body.event}`);
      pendingLog.append({
        hookId,
        attempts: 0,
        nextAttemptAt: Date.now(),
        redeliveredFrom: logId,
        hookRequest: { body },
        result: LogResult.Error,
      });

      await enqueueJobWithLog(
        {
          id: newLogId,
          type: webhookJobType,
          groupKey: hookId,
          dedupeKey: deliveryId,
          payload: serializeWebhookRedeliveryJobPayload({ rawBody, redeliveredFrom: logId }),
        },
        { key: pendingLog.key, payload: pendingLog.payload }
      );
    } catch (error: unknown) {
      reservation.release();

      if (
        error instanceof UniqueIntegrityConstraintViolationError &&
        error.constraint === 'jobs__type_dedupe_key'
      ) {
        throw new RequestError({
          code: 'hook.redelivery_in_progress',
          status: 409,
        });
      }

      throw error;
    }

    queue.wake();

    return { logId: newLogId };
  };
