import React from 'react';

/**
 * Lightweight, zero-dependency, XSS-safe Markdown-to-React renderer
 * (no dangerouslySetInnerHTML). Renders headings, bullet lists, fenced code
 * blocks, bold, inline code, and links cleanly while stripping raw HTML tags.
 */
function renderInline(text: string): React.ReactNode[] {
  const cleaned = text.replace(/<[^>]+>/g, '');
  const tokens: React.ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`|\[([^\]]+)\]\((https?:\/\/[^)\s]+)\))/g;
  let last = 0;
  let key = 0;
  let m: RegExpExecArray | null;

  while ((m = re.exec(cleaned)) !== null) {
    if (m.index > last) {
      tokens.push(cleaned.slice(last, m.index));
    }
    const full = m[0];
    if (full.startsWith('**') && full.endsWith('**')) {
      tokens.push(<strong key={key++}>{full.slice(2, -2)}</strong>);
    } else if (full.startsWith('`') && full.endsWith('`')) {
      tokens.push(
        <code
          key={key++}
          className="ds-mono"
          style={{
            padding: '1px 5px',
            borderRadius: 4,
            background: 'var(--ds-surface-2)',
            border: '1px solid var(--ds-border)',
            fontSize: '0.9em',
          }}
        >
          {full.slice(1, -1)}
        </code>,
      );
    } else if (m[2] && m[3]) {
      tokens.push(
        <a
          key={key++}
          href={m[3]}
          target="_blank"
          rel="noopener noreferrer"
          style={{ color: 'var(--ds-accent)', textDecoration: 'underline' }}
        >
          {m[2]}
        </a>,
      );
    }
    last = m.index + full.length;
  }

  if (last < cleaned.length) {
    tokens.push(cleaned.slice(last));
  }
  return tokens;
}

export function SimpleMarkdown({ content }: { content: string }): React.ReactElement {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i]!;
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Skip standalone raw HTML block lines (e.g. <p align="center"><img ...></p>)
    if (/^<\/?(?:p|div|img|a|br|picture|source|hr|table|tr|td|th|details|summary)\b[^>]*>$/i.test(trimmed)) {
      i++;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i]!.trim().startsWith('```')) {
        codeLines.push(lines[i]!);
        i++;
      }
      if (i < lines.length) i++;
      blocks.push(
        <pre
          key={key++}
          className="ds-mono"
          style={{
            margin: '8px 0',
            padding: '10px 12px',
            borderRadius: 6,
            background: 'var(--ds-bg)',
            border: '1px solid var(--ds-border)',
            overflowX: 'auto',
            fontSize: 12,
            lineHeight: 1.5,
          }}
        >
          <code>{codeLines.join('\n')}</code>
        </pre>,
      );
      continue;
    }

    // Heading
    const hMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (hMatch) {
      const level = hMatch[1]!.length;
      const size = level === 1 ? 16 : level === 2 ? 15 : 14;
      blocks.push(
        <div
          key={key++}
          style={{
            fontWeight: 700,
            fontSize: size,
            color: 'var(--ds-fg)',
            margin: '12px 0 6px',
          }}
        >
          {renderInline(hMatch[2]!)}
        </div>,
      );
      i++;
      continue;
    }

    // Bullet list
    if (/^[-*+]\s+/.test(trimmed)) {
      const items: React.ReactNode[] = [];
      while (i < lines.length && /^[-*+]\s+/.test(lines[i]!.trim())) {
        items.push(
          <li key={i} style={{ marginBottom: 4 }}>
            {renderInline(lines[i]!.trim().replace(/^[-*+]\s+/, ''))}
          </li>,
        );
        i++;
      }
      blocks.push(
        <ul key={key++} style={{ margin: '6px 0 10px', paddingLeft: 20 }}>
          {items}
        </ul>,
      );
      continue;
    }

    // Paragraph (join consecutive plain lines)
    const paraLines: string[] = [trimmed];
    i++;
    while (
      i < lines.length &&
      lines[i]!.trim() !== '' &&
      !lines[i]!.trim().startsWith('#') &&
      !lines[i]!.trim().startsWith('```') &&
      !/^[-*+]\s+/.test(lines[i]!.trim()) &&
      !/^<\/?(?:p|div|img|br)\b/i.test(lines[i]!.trim())
    ) {
      paraLines.push(lines[i]!.trim());
      i++;
    }
    const text = paraLines.join(' ').replace(/<[^>]+>/g, '').trim();
    if (text) {
      blocks.push(
        <p key={key++} style={{ margin: '0 0 10px' }}>
          {renderInline(text)}
        </p>,
      );
    }
  }

  return <div className="ds-md-rendered">{blocks}</div>;
}
