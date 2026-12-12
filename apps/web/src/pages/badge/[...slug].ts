import type { APIRoute } from 'astro';
import { handleBadgeSvg } from '../../lib/api-handlers.js';
import { getWebEnv } from '../../lib/env.js';

export const GET: APIRoute = async ({ params }) => {
  const env = await getWebEnv();
  return handleBadgeSvg(params.slug ?? '', env.DB);
};
