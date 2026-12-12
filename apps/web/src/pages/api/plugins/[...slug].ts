import type { APIRoute } from 'astro';
import { handlePluginJsonApi } from '../../../lib/api-handlers.js';
import { getWebEnv } from '../../../lib/env.js';

export const GET: APIRoute = async ({ params }) => {
  const env = await getWebEnv();
  return handlePluginJsonApi(params.slug ?? '', env.DB);
};
