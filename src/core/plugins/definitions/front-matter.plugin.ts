/**
 * YAML Front Matter Plugin
 * Renders a leading `---` … `---` YAML block as a key/value metadata table instead of
 * letting markdown-it read it as a horizontal rule followed by a setext heading.
 */

import { load, CORE_SCHEMA } from 'js-yaml';
import type { MarkdownIt } from 'markdown-it';
import type { MarkdownPlugin } from '../types';

const OPEN_FENCE = /^---[ \t]*$/;
const CLOSE_FENCE = /^(?:---|\.\.\.)[ \t]*$/;

type Escape = (text: string) => string;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function renderValue(value: unknown, escape: Escape): string {
  if (value === null || value === undefined) return '';
  if (Array.isArray(value)) {
    if (value.length === 0) return '';
    const items = value.map(item => `<li>${renderValue(item, escape)}</li>`).join('');
    return `<ul class="front-matter-list">${items}</ul>`;
  }
  if (isPlainObject(value)) return renderTable(value, escape, 'front-matter-nested');
  return escape(String(value));
}

function renderTable(data: Record<string, unknown>, escape: Escape, className: string): string {
  const rows = Object.entries(data)
    .map(([key, value]) => `<tr><th>${escape(key)}</th><td>${renderValue(value, escape)}</td></tr>`)
    .join('');
  return `<table class="${className}"><tbody>${rows}</tbody></table>`;
}

/** Wrap front matter output in a collapsible section that starts collapsed. */
function collapsible(label: string, content: string, modifier: string): string {
  return (
    `<details class="front-matter-details ${modifier}">` +
    `<summary class="front-matter-summary">${label}</summary>${content}</details>\n`
  );
}

/**
 * Render front matter source, collapsed by default. Valid YAML mappings become a table;
 * YAML that fails to parse, or is not a mapping, is shown verbatim as a YAML code block
 * under "Invalid YAML Frontmatter" so nothing is lost.
 */
export function renderFrontMatter(source: string, md: MarkdownIt): string {
  const escape: Escape = md.utils.escapeHtml;
  let data: unknown;
  let parsed = true;
  try {
    // CORE_SCHEMA keeps dates as the strings the author wrote (no Date conversion).
    data = load(source, { schema: CORE_SCHEMA });
  } catch {
    parsed = false;
  }

  if (parsed && (data == null || (isPlainObject(data) && Object.keys(data).length === 0))) {
    return '';
  }
  if (parsed && isPlainObject(data)) {
    return collapsible(
      'Frontmatter',
      renderTable(data, escape, 'front-matter'),
      'front-matter-valid'
    );
  }

  const highlighted = md.options.highlight?.(source, 'yaml', '') || escape(source);
  return collapsible(
    'Invalid YAML Frontmatter',
    `<pre class="front-matter-raw"><code class="hljs language-yaml">${highlighted}</code></pre>`,
    'front-matter-invalid'
  );
}

function installFrontMatter(md: MarkdownIt): void {
  md.block.ruler.before(
    'table',
    'front_matter',
    (state, startLine, endLine, silent) => {
      // Only the very first line of the document can open front matter.
      if (startLine !== 0 || state.blkIndent !== 0 || state.sCount[startLine] !== 0) return false;

      const lineText = (line: number) => state.src.slice(state.bMarks[line], state.eMarks[line]);
      if (!OPEN_FENCE.test(lineText(startLine))) return false;

      let closeLine = startLine + 1;
      while (closeLine < endLine && !CLOSE_FENCE.test(lineText(closeLine))) closeLine++;
      if (closeLine >= endLine) return false; // Unclosed: treat as ordinary markdown.

      if (silent) return true;

      const token = state.push('front_matter', '', 0);
      token.block = true;
      token.markup = '---';
      token.map = [startLine, closeLine + 1];
      token.content =
        closeLine > startLine + 1
          ? state.src.slice(state.bMarks[startLine + 1], state.eMarks[closeLine - 1])
          : '';

      state.line = closeLine + 1;
      return true;
    },
    { alt: [] }
  );

  md.renderer.rules.front_matter = (tokens, idx) =>
    renderFrontMatter(tokens[idx]?.content ?? '', md);
}

export const frontMatterPlugin: MarkdownPlugin = {
  id: 'frontMatter',
  name: 'YAML Front Matter',
  version: '1.0.0',
  description: 'Render leading YAML front matter as a metadata table',
  category: 'core',
  priority: 1,
  enabledByDefault: true,

  install(md) {
    installFrontMatter(md);
  },
};
