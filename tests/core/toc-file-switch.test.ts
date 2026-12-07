import { afterEach, describe, expect, it, vi } from 'vitest';
vi.mock('@utils/logger', () => ({ logger: { log: vi.fn(), warn: vi.fn(), error: vi.fn() } }));
vi.mock('@core/storage', async importOriginal => {
  const original = await importOriginal<typeof import('@core/storage')>();
  return {
    ...original,
    getSettings: vi.fn().mockResolvedValue(original.DEFAULT_SETTINGS),
    updateSetting: vi.fn().mockResolvedValue(undefined),
  };
});
import { TocSidebar } from '@components/toc-sidebar';
import { createComponentInstances } from '@core/component-manager';
import { setupFileLoadingListener } from '@core/event-handlers';

afterEach(() => {
  document.body.innerHTML = '';
});

function loadFile(): void {
  document.dispatchEvent(
    new CustomEvent('markview:loadFile', { detail: { content: '# Next', filename: 'next.md' } })
  );
}

describe('switching files inside the page', () => {
  it('closes an open TOC', async () => {
    document.body.innerHTML = '<div id="markview-container"><h1>Heading</h1></div>';
    const components = createComponentInstances();
    components.tocSidebar = new TocSidebar();
    await components.tocSidebar.initialize();
    components.tocSidebar.show();
    expect(components.tocSidebar.isVisible()).toBe(true);

    const renderContent = vi.fn().mockResolvedValue(undefined);
    const controller = new AbortController();
    const addListener = document.addEventListener.bind(document);
    // Scope the listener to this test so it does not leak into others
    vi.spyOn(document, 'addEventListener').mockImplementationOnce((type, handler) =>
      addListener(type, handler, { signal: controller.signal })
    );
    setupFileLoadingListener(components, { value: 'unknown' }, renderContent);

    loadFile();

    await vi.waitFor(() => expect(renderContent).toHaveBeenCalled());
    expect(components.tocSidebar.isVisible()).toBe(false);

    controller.abort();
    vi.restoreAllMocks();
    components.tocSidebar.destroy();
  });
});
