import sanitizeHtml from 'sanitize-html';

const ALLOWED_TAGS = [
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'p',
  'br',
  'hr',
  'ul',
  'ol',
  'li',
  'blockquote',
  'pre',
  'code',
  'strong',
  'em',
  'u',
  's',
  'a',
  'img',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
  'div',
  'span',
];

export function sanitizeCmsHtml(dirty: string): string {
  return sanitizeHtml(dirty, {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: {
      a: ['href', 'target', 'rel', 'class'],
      img: ['src', 'alt', 'width', 'height', 'class'],
      div: ['class'],
      span: ['class'],
      p: ['class'],
      h1: ['class'],
      h2: ['class'],
      h3: ['class'],
      table: ['class'],
    },
    allowedSchemes: ['http', 'https', 'mailto'],
    disallowedTagsMode: 'discard',
  });
}

export function sanitizeCustomCss(css: string | null | undefined): string | null {
  if (!css) return null;
  const cleaned = css
    .replace(/<\/?style[^>]*>/gi, '')
    .replace(/@import\b[^;]*;?/gi, '')
    .replace(/expression\s*\([^)]*\)/gi, '')
    .replace(/javascript\s*:/gi, '');
  return cleaned.trim() || null;
}

export function sanitizeSectionConfig(
  blockType: string,
  config: Record<string, unknown>,
): Record<string, unknown> {
  const next = { ...config };
  if (
    (blockType === 'rich_text' || blockType === 'custom_html') &&
    typeof next.html === 'string'
  ) {
    next.html = sanitizeCmsHtml(next.html);
  }
  if (typeof next.content === 'string' && blockType === 'rich_text') {
    next.content = sanitizeCmsHtml(next.content);
  }
  return next;
}
