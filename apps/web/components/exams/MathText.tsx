'use client';

import katex from 'katex';
import 'katex/dist/katex.min.css';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderTextWithKatex(raw: string): string {
  // Replace $$...$$ display math first, then $...$ inline math
  let html = '';
  let remaining = raw;

  const displayRegex = /\$\$([\s\S]+?)\$\$/;
  const inlineRegex = /\$([^$\n]+?)\$/;

  while (remaining.length > 0) {
    const dMatch = displayRegex.exec(remaining);
    const iMatch = inlineRegex.exec(remaining);

    let nextMatch: RegExpExecArray | null = null;
    let isDisplay = false;

    if (dMatch && (!iMatch || dMatch.index <= iMatch.index)) {
      nextMatch = dMatch;
      isDisplay = true;
    } else if (iMatch) {
      nextMatch = iMatch;
      isDisplay = false;
    }

    if (!nextMatch) {
      html += escapeHtml(remaining);
      break;
    }

    if (nextMatch.index > 0) {
      html += escapeHtml(remaining.slice(0, nextMatch.index));
    }

    const formula = nextMatch[1] ?? '';
    try {
      html += katex.renderToString(formula, {
        displayMode: isDisplay,
        throwOnError: false,
      });
    } catch {
      html += escapeHtml(nextMatch[0]);
    }

    remaining = remaining.slice(nextMatch.index + nextMatch[0].length);
  }

  return html;
}

export function MathText({ text, className }: { text: string; className?: string }) {
  return (
    <span
      className={className}
      dangerouslySetInnerHTML={{ __html: renderTextWithKatex(text) }}
    />
  );
}
