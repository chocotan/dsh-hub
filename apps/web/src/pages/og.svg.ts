import { escapeXml } from '@dsh/core';
import type { APIRoute } from 'astro';
import { CACHE_HEADERS } from '../lib/cache.js';

/**
 * Dynamic branded SVG Open Graph / Twitter Card image (1200x630).
 */
export const GET: APIRoute = async ({ request }) => {
  const url = new URL(request.url);
  const title = (url.searchParams.get('title') ?? 'DSH Plugin Store & Registry').slice(0, 72);
  const sub = (
    url.searchParams.get('sub') ??
    '15,000+ DeepSeek Harness (dsh.bundle) plugins from npm & GitHub with one-line install commands.'
  ).slice(0, 120);
  const badge = (url.searchParams.get('badge') ?? 'DEEPSEEK HARNESS PLUGIN STORE').slice(0, 36);

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#f6f3ec"/>
      <stop offset="100%" stop-color="#ede6d9"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect x="48" y="48" width="1104" height="534" rx="24" fill="#ffffff" stroke="#e4ddd0" stroke-width="2"/>
  <rect x="48" y="48" width="12" height="534" rx="6" fill="#c84b31"/>
  <rect x="108" y="108" width="380" height="38" rx="19" fill="#faece8" stroke="#e6b8ad" stroke-width="1.5"/>
  <text x="128" y="133" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="16" font-weight="700" fill="#c84b31">${escapeXml(badge)}</text>
  <text x="108" y="248" font-family="Inter, PingFang SC, Microsoft YaHei, sans-serif" font-size="52" font-weight="800" fill="#1c1917">${escapeXml(title)}</text>
  <text x="108" y="318" font-family="Inter, PingFang SC, Microsoft YaHei, sans-serif" font-size="25" fill="#57534e">${escapeXml(sub.slice(0, 62))}</text>
  ${sub.length > 62 ? `<text x="108" y="356" font-family="Inter, PingFang SC, Microsoft YaHei, sans-serif" font-size="25" fill="#57534e">${escapeXml(sub.slice(62))}</text>` : ''}
  <rect x="108" y="432" width="984" height="72" rx="12" fill="#1e1b18"/>
  <text x="140" y="476" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="24" font-weight="600" fill="#c84b31">$</text>
  <text x="170" y="476" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="24" fill="#f3efe8">dsh plugin --profile web add &lt;plugin-name&gt;</text>
</svg>`;

  return new Response(svg, {
    status: 200,
    headers: {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Cache-Control': CACHE_HEADERS.BADGE,
      'X-Content-Type-Options': 'nosniff',
    },
  });
};
