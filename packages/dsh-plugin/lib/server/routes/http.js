const MAX_BODY_BYTES = 64 * 1024;
export function sendJson(response, status, payload, extraHeaders) {
    if (response.writableEnded)
        return;
    response.writeHead(status, {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
        ...extraHeaders,
    });
    response.end(JSON.stringify(payload));
}
export function sendMethodNotAllowed(response, allowed) {
    if (response.writableEnded)
        return;
    response.writeHead(405, {
        allow: allowed,
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
    });
    response.end(JSON.stringify({ error: `Method not allowed. Allowed: ${allowed}` }));
}
export async function readJsonBody(request) {
    return new Promise((resolve) => {
        const chunks = [];
        let total = 0;
        let settled = false;
        const fail = (status, error) => {
            if (settled)
                return;
            settled = true;
            resolve({ ok: false, status, error });
        };
        request.on('data', (chunk) => {
            if (settled)
                return;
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
            if (settled)
                return;
            settled = true;
            if (total === 0) {
                resolve({ ok: true, data: {} });
                return;
            }
            try {
                const text = Buffer.concat(chunks).toString('utf8');
                const parsed = JSON.parse(text);
                if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
                    resolve({ ok: false, status: 400, error: 'JSON body must be an object' });
                    return;
                }
                resolve({ ok: true, data: parsed });
            }
            catch {
                resolve({ ok: false, status: 400, error: 'Invalid JSON request body' });
            }
        });
    });
}
export function parseRequestUrl(request) {
    const host = typeof request.headers.host === 'string' ? request.headers.host : 'localhost';
    try {
        return new URL(request.url ?? '/', `http://${host}`);
    }
    catch {
        return new URL('/', 'http://localhost');
    }
}
//# sourceMappingURL=http.js.map