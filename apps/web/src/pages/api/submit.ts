import type { APIRoute } from 'astro';
import { handleSubmitApi } from '../../lib/api-handlers.js';
import { getWebEnv } from '../../lib/env.js';

export const POST: APIRoute = async ({ request }) => {
  const env = await getWebEnv();
  return handleSubmitApi(request, {
    d1: env.DB,
    kv: env.CACHE_KV,
    syncQueue: env.SYNC_QUEUE,
    turnstileSecretKey: env.TURNSTILE_SECRET_KEY,
  });
};
