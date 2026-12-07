import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('@utils/logger', () => ({ logger: { log: vi.fn(), warn: vi.fn(), error: vi.fn() } }));
import { createTocSidebar, TocSidebar } from '@components/toc-sidebar';
import { logger } from '@utils/logger';

beforeEach(() => {
  document.body.innerHTML = '';
});
afterEach(() => vi.restoreAllMocks());

describe('toc-sidebar initialize Promise contract', () => {
  it('executes immediately and resolves even without headings', async () => {
    const sidebar = new TocSidebar();
    const pending = sidebar.initialize();
    expect(pending).toBeInstanceOf(Promise);
    expect(logger.log).toHaveBeenCalledWith('[TocSidebar] No headings found, not showing TOC');
    await expect(pending).resolves.toBeUndefined();
    sidebar.destroy();
  });

  it('creates heading navigation immediately', async () => {
    document.body.innerHTML = '<div id="markview-container"><h1>Heading</h1></div>';
    const sidebar = new TocSidebar();
    const pending = sidebar.initialize();
    expect(document.querySelector('#markview-toc-sidebar')).not.toBeNull();
    await expect(pending).resolves.toBeUndefined();
    sidebar.destroy();
  });

  it('rejects synchronous initialization errors instead of throwing', async () => {
    const sidebar = new TocSidebar();
    const failure = new Error('DOM unavailable');
    vi.spyOn(document, 'getElementById').mockImplementation(() => {
      throw failure;
    });
    await expect(sidebar.initialize()).rejects.toBe(failure);
  });
});

describe('toc-sidebar starts closed on every page load', () => {
  const page = '<div id="markview-container"><h1>Heading</h1><h2>Section</h2></div>';

  it('starts closed even when a stored tocVisible value is true', async () => {
    document.body.innerHTML = page;
    vi.mocked(chrome.storage.local.get).mockResolvedValue({ tocVisible: true } as never);
    const hidden = vi.fn();
    document.addEventListener('markview:tocHidden', hidden);
    const appendChild = document.body.appendChild.bind(document.body);
    let displayWhenInserted: string | undefined;
    vi.spyOn(document.body, 'appendChild').mockImplementation(<T extends Node>(node: T): T => {
      if (node instanceof HTMLElement && node.id === 'markview-toc-sidebar') {
        displayWhenInserted = node.style.display;
      }
      return appendChild(node);
    });

    const sidebar = await createTocSidebar();
    const toc = document.getElementById('markview-toc-sidebar')!;

    // Hidden before insertion, so an open TOC never flashes
    expect(displayWhenInserted).toBe('none');
    expect(toc.style.display).toBe('none');
    expect(sidebar.isVisible()).toBe(false);
    expect(hidden).toHaveBeenCalledOnce();
    document.removeEventListener('markview:tocHidden', hidden);
    sidebar.destroy();
  });

  it('opens and closes on the current page without writing to storage', async () => {
    document.body.innerHTML = page;
    vi.mocked(chrome.storage.local.set).mockClear();
    const sidebar = new TocSidebar();
    await sidebar.initialize();
    const toc = document.getElementById('markview-toc-sidebar')!;

    sidebar.show();
    expect(toc.style.display).toBe('');
    expect(sidebar.isVisible()).toBe(true);
    sidebar.hide();
    expect(toc.style.display).toBe('none');
    expect(sidebar.isVisible()).toBe(false);

    expect(chrome.storage.local.set).not.toHaveBeenCalled();
    sidebar.destroy();
  });

  it('does not carry an opened TOC over to the next page load', async () => {
    document.body.innerHTML = page;
    const first = new TocSidebar();
    await first.initialize();
    first.show();
    expect(first.isVisible()).toBe(true);
    first.destroy();

    document.body.innerHTML = page;
    const next = new TocSidebar();
    await next.initialize();
    expect(document.getElementById('markview-toc-sidebar')!.style.display).toBe('none');
    expect(next.isVisible()).toBe(false);
    next.destroy();
  });
});
