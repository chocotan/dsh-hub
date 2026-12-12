import type { APIRoute } from 'astro';
import { handleWebInternalApi } from '../../../../lib/api-handlers.js';
import { getWebEnv } from '../../../../lib/env.js';

export const POST: APIRoute = async ({ request }) => {
  const env = await getWebEnv();
  return handleWebInternalApi(request, {
    d1: env.DB,
    enrichQueue: env.ENRICH_QUEUE,
    adminToken: env.ADMIN_TOKEN,
  });
};
