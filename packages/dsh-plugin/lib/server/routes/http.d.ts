import type { IncomingMessage, ServerResponse } from 'node:http';
export declare function sendJson(response: ServerResponse, status: number, payload: unknown, extraHeaders?: Record<string, string>): void;
export declare function sendMethodNotAllowed(response: ServerResponse, allowed: string): void;
export declare function readJsonBody<T = Record<string, unknown>>(request: IncomingMessage): Promise<{
    ok: true;
    data: T;
} | {
    ok: false;
    status: number;
    error: string;
}>;
export declare function parseRequestUrl(request: IncomingMessage): URL;
//# sourceMappingURL=http.d.ts.map