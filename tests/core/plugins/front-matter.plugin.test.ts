import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MarkdownRenderer, clearRendererCache } from '@core/markdown';

vi.mock('@utils/logger', () => ({
  logger: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

vi.mock('@utils/highlight-loader', () => ({
  highlightCodeSync: (code: string) => code,
}));

const render = (markdown: string) => new MarkdownRenderer().render(markdown);

describe('frontMatter plugin', () => {
  beforeEach(() => clearRendererCache());

  it('renders YAML front matter as a key/value table instead of an hr and heading', () => {
    const html = render(
      [
        '---',
        'id: Learnings',
        'aliases: []',
        'Author: "Vassilis Vatikiotis"',
        'createdOn: "December 06, 2026"',
        'excalidraw-open-md: true',
        '---',
        '',
        '# Title',
      ].join('\n')
    );

    expect(html).toContain('<table class="front-matter">');
    expect(html).toContain('<tr><th>id</th><td>Learnings</td></tr>');
    expect(html).toContain('<tr><th>aliases</th><td></td></tr>');
    expect(html).toContain('<tr><th>Author</th><td>Vassilis Vatikiotis</td></tr>');
    expect(html).toContain('<tr><th>createdOn</th><td>December 06, 2026</td></tr>');
    expect(html).toContain('<tr><th>excalidraw-open-md</th><td>true</td></tr>');
    expect(html).not.toContain('<hr');
    expect(html).not.toContain('<h2');
    expect(html).toMatch(/<h1[^>]*>Title<\/h1>/);
  });

  it('keeps unquoted dates as written', () => {
    expect(render('---\ndate: 2026-12-06\n---\n')).toContain('<td>2026-12-06</td>');
  });

  it('renders lists and nested mappings', () => {
    const html = render('---\ntags:\n  - a\n  - b\nmeta:\n  x: 1\n---\n');
    expect(html).toContain('<ul class="front-matter-list"><li>a</li><li>b</li></ul>');
    expect(html).toContain(
      '<table class="front-matter-nested"><tbody><tr><th>x</th><td>1</td></tr></tbody></table>'
    );
  });

  it('escapes HTML in keys and values', () => {
    const html = render('---\n"<b>k</b>": "<img src=x onerror=alert(1)>"\n---\n');
    expect(html).toContain('&lt;b&gt;k&lt;/b&gt;');
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
  });

  it('falls back to a YAML code block when the YAML is invalid', () => {
    const html = render('---\nkey: [unclosed\n---\n');
    expect(html).toContain('<pre class="front-matter-raw">');
    expect(html).toContain('key: [unclosed');
    expect(html).not.toContain('<table');
  });

  it('renders nothing for empty front matter', () => {
    expect(render('---\n---\n\ntext').trim()).toBe('<p>text</p>');
  });

  it('only treats a block on the first line as front matter', () => {
    const html = render('intro\n\n---\nkey: value\n---\n');
    expect(html).not.toContain('front-matter');
    expect(html).toContain('<hr');
  });

  it('leaves an unclosed opening fence as a horizontal rule', () => {
    const html = render('---\nkey: value\n');
    expect(html).not.toContain('front-matter');
    expect(html).toContain('<hr');
  });

  it('accepts ... as the closing fence', () => {
    expect(render('---\nk: v\n...\n')).toContain('<tr><th>k</th><td>v</td></tr>');
  });

  it('wraps valid front matter in a collapsed "Frontmatter" section', () => {
    const html = render('---\nk: v\n---\n');
    expect(html).toContain(
      '<details class="front-matter-details front-matter-valid">' +
        '<summary class="front-matter-summary">Frontmatter</summary>' +
        '<table class="front-matter">'
    );
    expect(html).not.toMatch(/<details[^>]*\bopen\b/);
  });

  it('wraps invalid front matter in a collapsed "Invalid YAML Frontmatter" section', () => {
    const html = render('---\nkey: [unclosed\n---\n');
    expect(html).toContain(
      '<details class="front-matter-details front-matter-invalid">' +
        '<summary class="front-matter-summary">Invalid YAML Frontmatter</summary>' +
        '<pre class="front-matter-raw">'
    );
    expect(html).not.toMatch(/<details[^>]*\bopen\b/);
  });
});
