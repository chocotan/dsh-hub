export function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function estimateTextWidth(text: string): number {
  let width = 0;
  for (const ch of text) {
    if (/[ijlI1.,!|:'` ]/.test(ch)) width += 4.2;
    else if (/[mwMW@]/.test(ch)) width += 8.6;
    else if (/[^\x00-\x7F]/.test(ch)) width += 11;
    else width += 6.6;
  }
  return Math.ceil(width);
}

export interface BadgeOptions {
  label?: string;
  version: string;
  color?: string;
}

/**
 * Generates an XSS-safe Shields.io-style SVG badge with dynamically computed box width.
 */
export function renderVersionBadgeSvg(options: BadgeOptions): string {
  const labelText = (options.label ?? 'dsh-plugin').slice(0, 40);
  const versionText = (options.version || 'unreleased').slice(0, 64);
  const color = /^#[0-9a-fA-F]{3,8}$/.test(options.color ?? '')
    ? options.color!
    : '#2563eb';

  const padX = 10;
  const labelWidth = Math.max(40, estimateTextWidth(labelText) + padX * 2);
  const valueWidth = Math.max(36, estimateTextWidth(versionText) + padX * 2);
  const totalWidth = labelWidth + valueWidth;

  const escapedLabel = escapeXml(labelText);
  const escapedValue = escapeXml(versionText);
  const labelCenter = Math.round((labelWidth / 2) * 10);
  const valueCenter = Math.round((labelWidth + valueWidth / 2) * 10);

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${totalWidth}" height="20" role="img" aria-label="${escapedLabel}: ${escapedValue}">`,
    `<title>${escapedLabel}: ${escapedValue}</title>`,
    `<linearGradient id="s" x2="0" y2="100%"><stop offset="0" stop-color="#bbb" stop-opacity=".1"/><stop offset="1" stop-opacity=".1"/></linearGradient>`,
    `<clipPath id="r"><rect width="${totalWidth}" height="20" rx="3" fill="#fff"/></clipPath>`,
    `<g clip-path="url(#r)">`,
    `<rect width="${labelWidth}" height="20" fill="#555"/>`,
    `<rect x="${labelWidth}" width="${valueWidth}" height="20" fill="${color}"/>`,
    `<rect width="${totalWidth}" height="20" fill="url(#s)"/>`,
    `</g>`,
    `<g fill="#fff" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" text-rendering="geometricPrecision" font-size="110">`,
    `<text aria-hidden="true" x="${labelCenter}" y="150" fill="#010101" fill-opacity=".3" transform="scale(.1)">${escapedLabel}</text>`,
    `<text x="${labelCenter}" y="140" transform="scale(.1)" fill="#fff">${escapedLabel}</text>`,
    `<text aria-hidden="true" x="${valueCenter}" y="150" fill="#010101" fill-opacity=".3" transform="scale(.1)">${escapedValue}</text>`,
    `<text x="${valueCenter}" y="140" transform="scale(.1)" fill="#fff">${escapedValue}</text>`,
    `</g>`,
    `</svg>`,
  ].join('');
}
