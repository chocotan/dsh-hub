import type { APIRoute } from 'astro';
import { handleSearchApi } from '../../lib/api-handlers.js';
import { getWebEnv } from '../../lib/env.js';

export const GET: APIRoute = async ({ request }) => {
  const env = await getWebEnv();
  return handleSearchApi(request, env.DB);
};
