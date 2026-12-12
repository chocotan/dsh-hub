import type { APIRoute } from 'astro';
import { handleRobotsTxt } from '../lib/api-handlers.js';
import { getWebEnv } from '../lib/env.js';

export const GET: APIRoute = async ({ request }) => {
  const env = await getWebEnv();
  const origin = env.SITE_ORIGIN ?? new URL(request.url).origin;
  return handleRobotsTxt(origin);
};
