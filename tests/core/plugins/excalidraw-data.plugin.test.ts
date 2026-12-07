import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MarkdownRenderer, clearRendererCache } from '@core/markdown';

vi.mock('@utils/logger', () => ({
  logger: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

vi.mock('@utils/highlight-loader', () => ({
  highlightCodeSync: (code: string) => code,
}));

const render = (markdown: string) => new MarkdownRenderer().render(markdown);

const OPEN = '<details class="excalidraw-data"><summary class="excalidraw-data-summary">';

const drawing = [
  '# Learnings',
  '',
  'Notes.',
  '',
  '%%',
  '# Excalidraw Data',
  '',
  '## Text Elements',
  'Hello ^abc123',
  '',
  '## Drawing',
  '```compressed-json',
  'N4KAkARALgngDgUwgLgAQQQDwMYEMA2',
  '```',
  '%%',
].join('\n');

describe('excalidrawData plugin', () => {
  beforeEach(() => clearRendererCache());

  it('collapses the Excalidraw Data heading and everything under it', () => {
    const html = render(drawing);

    expect(html).toContain(`${OPEN}<h1>Excalidraw Data</h1>\n</summary>\n<h2>Text Elements</h2>`);
    expect(html).not.toMatch(/<details[^>]*\bopen\b/);
    // Content up to the end of the document is inside the section
    expect(html).toMatch(
      /<h2>Drawing<\/h2>\n<pre[\s\S]*N4KAkARALgngDgUwgLgAQQQDwMYEMA2[\s\S]*<\/pre>\n<\/details>\n$/
    );
    // Content before it is untouched and outside
    expect(html.indexOf('<h1>Learnings</h1>')).toBeLessThan(html.indexOf(OPEN));
    expect(html).toContain('<p>Notes.</p>');
  });

  it('hides the %% comment marker lines around the section', () => {
    expect(render(drawing)).not.toContain('%%');
  });

  it('removes a %% marker that is the last line of a paragraph but keeps the paragraph', () => {
    const html = render('# Excalidraw Data\n\n## Text Elements\nHello ^abc\n%%');
    expect(html).toContain('<p>Hello ^abc</p>');
    expect(html).not.toContain('%%');
  });

  it('ends the section at the next level-1 heading', () => {
    const html = render('# Excalidraw Data\n\ninside\n\n# After\n\noutside');
    expect(html).toContain('<p>inside</p>\n</details>\n<h1>After</h1>\n<p>outside</p>');
  });

  it('leaves documents without an Excalidraw Data heading unchanged', () => {
    const markdown = '%%\n# Other\n\n## Excalidraw Data\n\ntext\n%%';
    const html = render(markdown);
    expect(html).not.toContain('excalidraw-data');
    expect(html).toContain('%%');
  });

  it('does not touch %% outside the section', () => {
    const html = render('Keep %%\n\n%%\n\nmiddle\n\n# Excalidraw Data\n\nx');
    expect(html).toContain('<p>Keep %%</p>\n<p>%%</p>\n<p>middle</p>');
  });
});
