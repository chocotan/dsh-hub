import type { IncomingMessage, ServerResponse } from 'node:http';

const MAX_BODY_BYTES = 64 * 1024;

export function sendJson(
  response: ServerResponse,
  status: number,
  payload: unknown,
  extraHeaders?: Record<string, string>,
): void {
  if (response.writableEnded) return;
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    ...extraHeaders,
  });
  response.end(JSON.stringify(payload));
}

export function sendMethodNotAllowed(response: ServerResponse, allowed: string): void {
  if (response.writableEnded) return;
  response.writeHead(405, {
    allow: allowed,
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  });
  response.end(JSON.stringify({ error: `Method not allowed. Allowed: ${allowed}` }));
}

export async function readJsonBody<T = Record<string, unknown>>(
  request: IncomingMessage,
): Promise<{ ok: true; data: T } | { ok: false; status: number; error: string }> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    let total = 0;
    let settled = false;

    const fail = (status: number, error: string) => {
      if (settled) return;
      settled = true;
      resolve({ ok: false, status, error });
    };

    request.on('data', (chunk: Buffer) => {
      if (settled) return;
      total += chunk.byteLength;
      if (total > MAX_BODY_BYTES) {
        request.resume();
        fail(413, 'Request body exceeded 64 KiB limit');
        return;
      }
      chunks.push(chunk);
    });

    request.on('error', () => fail(400, 'Failed to read request body'));

    request.on('end', () => {
      if (settled) return;
      settled = true;
      if (total === 0) {
        resolve({ ok: true, data: {} as T });
        return;
      }
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        const parsed = JSON.parse(text);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          resolve({ ok: false, status: 400, error: 'JSON body must be an object' });
          return;
        }
        resolve({ ok: true, data: parsed as T });
      } catch {
        resolve({ ok: false, status: 400, error: 'Invalid JSON request body' });
      }
    });
  });
}

export function parseRequestUrl(request: IncomingMessage): URL {
  const host = typeof request.headers.host === 'string' ? request.headers.host : 'localhost';
  try {
    return new URL(request.url ?? '/', `http://${host}`);
  } catch {
    return new URL('/', 'http://localhost');
  }
}
