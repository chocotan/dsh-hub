import {
  AdminBlockRequestSchema,
  AdminReenrichRequestSchema,
  IngestRequestSchema,
  PRIORITY,
  type EnrichQueueMessage,
  type SyncQueueMessage,
} from '@dsh/core';
import { ingestPluginSnapshot } from '@dsh/db';
import type { FetchFn } from './http.js';
import { runMultiSourceDiscoveryDetailed } from './sync/scheduler.js';

export interface InternalApiDeps {
  d1: D1Database;
  syncQueue?: {
    send(message: SyncQueueMessage): Promise<unknown>;
    sendBatch(messages: Iterable<{ body: SyncQueueMessage }>): Promise<unknown>;
  };
  enrichQueue?: Pick<Queue<EnrichQueueMessage>, 'send'>;
  adminToken?: string;
  githubToken?: string;
  fetchFn?: FetchFn;
}

function isAuthorized(request: Request, adminToken?: string): boolean {
  if (!adminToken) return false;
  const auth = request.headers.get('authorization');
  if (!auth?.startsWith('Bearer ')) return false;
  const token = auth.slice('Bearer '.length).trim();
  return token.length > 0 && token === adminToken;
}

function jsonResponse(body: unknown, status = 200, extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
  });
}

export async function handleInternalRequest(
  request: Request,
  deps: InternalApiDeps,
  now = Math.floor(Date.now() / 1000),
): Promise<Response> {
  if (!isAuthorized(request, deps.adminToken)) {
    return jsonResponse({ error: 'Unauthorized' }, 401);
  }

  const url = new URL(request.url);
  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Method Not Allowed' }, 405);
  }

  if (url.pathname === '/api/internal/discover') {
    if (!deps.syncQueue) {
      return jsonResponse({ error: 'SYNC_QUEUE is not configured' }, 500);
    }
    const summary = await runMultiSourceDiscoveryDetailed(
      {
        d1: deps.d1,
        syncQueue: deps.syncQueue,
        githubToken: deps.githubToken,
        fetchFn: deps.fetchFn,
      },
      now,
    );
    return jsonResponse({ status: 'discovered', ...summary }, 200);
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON body' }, 400);
  }

  if (url.pathname === '/api/internal/ingest') {
    const parsed = IngestRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return jsonResponse(
        { error: 'Validation failed', details: parsed.error.flatten() },
        400,
      );
    }

    const result = await ingestPluginSnapshot(deps.d1, parsed.data, now);
    if (!result.ok) {
      const headers =
        result.status === 429 && result.retryAfterSec
          ? { 'Retry-After': String(result.retryAfterSec) }
          : undefined;
      return jsonResponse({ error: result.error }, result.status, headers);
    }

    return jsonResponse(
      {
        status: 'ingested',
        plugin_id: result.pluginId,
        slug: result.slug,
        updated_at: result.updatedAt,
      },
      200,
    );
  }

  if (url.pathname === '/api/internal/admin/block') {
    const parsed = AdminBlockRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return jsonResponse({ error: 'Validation failed', details: parsed.error.flatten() }, 400);
    }

    const res = await deps.d1
      .prepare(
        `UPDATE plugins SET status = 'blocked', last_error = ?, updated_at = ? WHERE id = ?`,
      )
      .bind(parsed.data.reason ?? 'Blocked by admin', now, parsed.data.plugin_id)
      .run();

    if ((res.meta?.changes ?? 0) === 0) {
      return jsonResponse({ error: 'Plugin not found' }, 404);
    }
    return jsonResponse({ status: 'blocked', plugin_id: parsed.data.plugin_id }, 200);
  }

  if (url.pathname === '/api/internal/admin/reenrich') {
    const parsed = AdminReenrichRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return jsonResponse({ error: 'Validation failed', details: parsed.error.flatten() }, 400);
    }

    const row = await deps.d1
      .prepare(`SELECT id, last_commit_sha FROM plugins WHERE id = ?`)
      .bind(parsed.data.plugin_id)
      .first<{ id: string; last_commit_sha: string | null }>();

    if (!row) {
      return jsonResponse({ error: 'Plugin not found' }, 404);
    }

    await deps.d1
      .prepare(
        `UPDATE plugins SET ai_runs_24h = 0, ai_status = 'pending', priority = ?, updated_at = ? WHERE id = ?`,
      )
      .bind(PRIORITY.USER_SUBMIT, now, row.id)
      .run();

    if (deps.enrichQueue) {
      await deps.enrichQueue.send({
        pluginId: row.id,
        commitSha: row.last_commit_sha,
        priority: PRIORITY.USER_SUBMIT,
        force: parsed.data.force,
        enqueuedAt: now,
      });
    }

    return jsonResponse({ status: 'reenrich_queued', plugin_id: row.id }, 202);
  }

  return jsonResponse({ error: 'Not Found' }, 404);
}
