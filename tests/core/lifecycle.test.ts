import { describe, it, expect, vi } from 'vitest';
import { createExtensionState } from '@core/lifecycle';

describe('Lifecycle Module', () => {
  describe('createExtensionState', () => {
    it('should create initial extension state with correct structure', () => {
      const state = createExtensionState();

      expect(state).toBeDefined();
      expect(state.components).toBeDefined();
      expect(state.cachedMarkdownSource).toEqual({ value: null });
      expect(state.markdownSourceType).toEqual({ value: 'unknown' });
      expect(state.isExtensionActive).toEqual({ value: false });
      expect(state.currentDocument).toEqual({ url: '', title: '' });
    });

    it('should create state with all component slots initialized to null', () => {
      const state = createExtensionState();

      expect(state.components.tocSidebar).toBeNull();
      expect(state.components.tocToggleButton).toBeNull();
      expect(state.components.themeToggle).toBeNull();
      expect(state.components.centeredToggle).toBeNull();
      expect(state.components.rawToggle).toBeNull();
      expect(state.components.scrollTopButton).toBeNull();
      expect(state.components.codeCopy).toBeNull();
      expect(state.components.actionButtons).toBeNull();
    });

    it('should create independent state instances', () => {
      const state1 = createExtensionState();
      const state2 = createExtensionState();

      expect(state1).not.toBe(state2);
      expect(state1.components).not.toBe(state2.components);
      expect(state1.cachedMarkdownSource).not.toBe(state2.cachedMarkdownSource);
    });
  });
});

describe('initializeExtension re-runs', () => {
  it('registers page listeners only once and keeps the same components object', async () => {
    vi.resetModules();
    vi.doMock('@utils/validation', () => ({ validateMarkdownPage: () => 'browser-rendered' }));
    vi.doMock('@utils/i18n', () => ({ initI18n: vi.fn().mockResolvedValue(undefined) }));
    vi.doMock('@utils/console-welcome', () => ({ showWelcomeMessage: vi.fn() }));
    vi.doMock('@utils/highlight-loader', () => ({ initializeHighlightJS: vi.fn() }));
    vi.doMock('@core/document-renderer', () => ({
      renderMarkdownContent: vi.fn().mockResolvedValue(undefined),
    }));
    vi.doMock('@core/component-manager', async importOriginal => ({
      ...(await importOriginal<typeof import('@core/component-manager')>()),
      initializeComponents: vi.fn().mockResolvedValue(undefined),
    }));
    vi.doMock('@core/storage', async importOriginal => {
      const original = await importOriginal<typeof import('@core/storage')>();
      return {
        ...original,
        getSettings: vi.fn().mockResolvedValue({ ...original.DEFAULT_SETTINGS, enabled: true }),
        onSettingsChanged: vi.fn(),
      };
    });

    const lifecycle = await import('@core/lifecycle');
    const { onSettingsChanged } = await import('@core/storage');
    const addMessageListener = vi.mocked(chrome.runtime.onMessage.addListener);
    addMessageListener.mockClear();

    const state = lifecycle.createExtensionState();
    const components = state.components;

    await lifecycle.initializeExtension(state);
    await lifecycle.initializeExtension(state); // e.g. extension turned off and on again

    // One each: popup TOC control and recent-documents loading
    expect(addMessageListener).toHaveBeenCalledTimes(2);
    expect(onSettingsChanged).toHaveBeenCalledTimes(1);
    expect(state.components).toBe(components);

    vi.doUnmock('@utils/validation');
    vi.doUnmock('@utils/i18n');
    vi.doUnmock('@utils/console-welcome');
    vi.doUnmock('@utils/highlight-loader');
    vi.doUnmock('@core/document-renderer');
    vi.doUnmock('@core/component-manager');
    vi.doUnmock('@core/storage');
  });
});
