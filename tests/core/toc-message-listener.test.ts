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
import type { TocToggleButton } from '@components/toc-toggle';
import { createComponentInstances } from '@core/component-manager';
import { setupTocMessageListener } from '@core/event-handlers';
import { updateSetting } from '@core/storage';

type Listener = (message: unknown, sender: unknown, sendResponse: (r: unknown) => void) => void;

afterEach(() => {
  vi.mocked(chrome.runtime.onMessage.addListener).mockClear();
  document.body.innerHTML = '';
});

// The toggle button marks MarkView's UI as active on the page
const activeToggle = {} as TocToggleButton;

async function setup({ withSidebar = true, active = true } = {}) {
  document.body.innerHTML = '<div id="markview-container"><h1>Heading</h1></div>';
  const components = createComponentInstances();
  if (active) components.tocToggleButton = activeToggle;
  if (withSidebar) {
    components.tocSidebar = new TocSidebar();
    await components.tocSidebar.initialize();
  }
  setupTocMessageListener(components);
  const { calls } = vi.mocked(chrome.runtime.onMessage.addListener).mock;
  const listener = calls[calls.length - 1]?.[0] as Listener;
  const send = (message: unknown) => {
    const sendResponse = vi.fn();
    listener(message, {}, sendResponse);
    return sendResponse;
  };
  return { components, send };
}

describe('popup TOC control on the current page', () => {
  it('reports and changes visibility of this page only, without storage writes', async () => {
    const { components, send } = await setup();

    expect(send({ type: 'markview:getTocVisible' })).toHaveBeenCalledWith({ visible: false });

    send({ type: 'markview:setTocVisible', visible: true });
    await vi.waitFor(() => expect(components.tocSidebar!.isVisible()).toBe(true));
    expect(send({ type: 'markview:getTocVisible' })).toHaveBeenCalledWith({ visible: true });

    send({ type: 'markview:setTocVisible', visible: false });
    expect(components.tocSidebar!.isVisible()).toBe(false);

    expect(updateSetting).not.toHaveBeenCalled();
    components.tocSidebar!.destroy();
  });

  it('ignores malformed visibility messages', async () => {
    const { components, send } = await setup();
    const sendResponse = send({ type: 'markview:setTocVisible', visible: 'yes' });
    expect(sendResponse).not.toHaveBeenCalled();
    expect(components.tocSidebar!.isVisible()).toBe(false);
    components.tocSidebar!.destroy();
  });

  it('does not answer or create a sidebar while MarkView is disabled on the page', async () => {
    const { components, send } = await setup({ withSidebar: false, active: false });

    expect(send({ type: 'markview:getTocVisible' })).not.toHaveBeenCalled();
    expect(send({ type: 'markview:setTocVisible', visible: true })).not.toHaveBeenCalled();
    await new Promise(resolve => setTimeout(resolve, 0));

    expect(components.tocSidebar).toBeNull();
    expect(document.querySelectorAll('#markview-toc-sidebar')).toHaveLength(0);
  });

  it('creates only one sidebar when asked to open it twice in quick succession', async () => {
    const { components, send } = await setup({ withSidebar: false });

    send({ type: 'markview:setTocVisible', visible: true });
    send({ type: 'markview:setTocVisible', visible: true });

    await vi.waitFor(() => expect(components.tocSidebar?.isVisible()).toBe(true));
    expect(document.querySelectorAll('#markview-toc-sidebar')).toHaveLength(1);
    components.tocSidebar!.destroy();
  });
});
