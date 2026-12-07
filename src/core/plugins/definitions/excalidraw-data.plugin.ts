/**
 * Excalidraw Data Plugin
 * Obsidian Excalidraw drawings (`.excalidraw.md`) end with a `# Excalidraw Data` section holding the
 * drawing's text elements and compressed scene data, usually wrapped in Obsidian `%%` comment markers.
 * This collapses that heading and everything under it (up to the next level-1 heading) into a
 * `<details>` section that starts collapsed, and drops the `%%` marker lines around it.
 *
 * The heading itself becomes the clickable summary, so it keeps its place (and id) in the TOC.
 */

import type { MarkdownIt } from 'markdown-it';
import type { MarkdownPlugin } from '../types';

type Token = ReturnType<MarkdownIt['parse']>[number];
type StateCore = Parameters<Parameters<MarkdownIt['core']['ruler']['push']>[1]>[0];

const SECTION_TITLE = 'Excalidraw Data';
const COMMENT_MARKER = '%%';

function isTopLevelH1(token: Token | undefined): boolean {
  return token?.type === 'heading_open' && token.tag === 'h1' && token.level === 0;
}

/**
 * Remove `%%` marker lines from the paragraph whose `paragraph_open` is at `index`.
 * Returns the number of tokens removed (3 if the paragraph became empty, otherwise 0).
 */
function stripCommentMarkers(tokens: Token[], index: number): number {
  const inline = tokens[index + 1];
  if (tokens[index]?.type !== 'paragraph_open' || inline?.type !== 'inline') return 0;

  const lines = inline.content.split('\n');
  const kept = lines.filter(line => line.trim() !== COMMENT_MARKER);
  if (kept.length === lines.length) return 0;
  if (kept.length > 0) {
    inline.content = kept.join('\n');
    return 0;
  }
  tokens.splice(index, 3);
  return 3;
}

function htmlBlock(state: StateCore, content: string): Token {
  const token = new state.Token('html_block', '', 0);
  token.content = content;
  token.block = true;
  return token;
}

function collapseExcalidrawData(state: StateCore): void {
  const tokens = state.tokens;

  let start = tokens.findIndex(
    (token, i) => isTopLevelH1(token) && tokens[i + 1]?.content.trim() === SECTION_TITLE
  );
  if (start === -1) return;

  // Drop the opening `%%` marker just before the heading
  if (start >= 3 && tokens[start - 1]?.type === 'paragraph_close') {
    start -= stripCommentMarkers(tokens, start - 3);
  }

  // Section ends at the next top-level h1, or at the end of the document
  let end = start + 3; // heading_open, inline, heading_close
  while (end < tokens.length && !isTopLevelH1(tokens[end])) {
    if (tokens[end]?.type === 'paragraph_open' && tokens[end]?.level === 0) {
      const removed = stripCommentMarkers(tokens, end);
      if (removed > 0) continue;
    }
    end++;
  }

  tokens.splice(end, 0, htmlBlock(state, '</details>\n'));
  tokens.splice(start + 3, 0, htmlBlock(state, '</summary>\n'));
  tokens.splice(
    start,
    0,
    htmlBlock(state, '<details class="excalidraw-data"><summary class="excalidraw-data-summary">')
  );
}

export const excalidrawDataPlugin: MarkdownPlugin = {
  id: 'excalidrawData',
  name: 'Excalidraw Data Section',
  version: '1.0.0',
  description: 'Collapse the "Excalidraw Data" section of Obsidian Excalidraw drawings',
  category: 'extensions',
  priority: 68,
  enabledByDefault: true,

  install(md) {
    // After block parsing, before inline parsing: heading text is still the raw source
    md.core.ruler.after('block', 'excalidraw_data', state => {
      collapseExcalidrawData(state);
    });
  },
};
