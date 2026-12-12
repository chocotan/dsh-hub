import type { EnrichQueueMessage, SyncQueueMessage } from '@dsh/core';
import { fetchWithTimeout, type FetchFn } from './http.js';

export interface DlqAlertPayload {
  queue: string;
  messageId: string;
  attempts: number;
  body: unknown;
  timestamp: string;
}

export async function handleDeadLetterBatch(
  batch: MessageBatch<SyncQueueMessage | EnrichQueueMessage>,
  options: { webhookUrl?: string; fetchFn?: FetchFn } = {},
): Promise<number> {
  let processed = 0;

  for (const msg of batch.messages) {
    const alert: DlqAlertPayload = {
      queue: batch.queue,
      messageId: msg.id,
      attempts: msg.attempts,
      body: msg.body,
      timestamp: new Date().toISOString(),
    };

    console.error('[DLQ_ALERT]', JSON.stringify(alert));

    if (options.webhookUrl) {
      try {
        await fetchWithTimeout(
          options.webhookUrl,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(alert),
          },
          { fetchFn: options.fetchFn, timeoutMs: 5000 },
        );
      } catch (err) {
        console.error('[DLQ_WEBHOOK_FAILED]', err);
      }
    }

    msg.ack();
    processed++;
  }

  return processed;
}
