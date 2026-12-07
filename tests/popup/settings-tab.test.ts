import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('@core/storage', async importOriginal => {
  const original = await importOriginal<typeof import('@core/storage')>();
  return {
    ...original,
    getSettings: vi.fn().mockResolvedValue(original.DEFAULT_SETTINGS),
    updateSetting: vi.fn().mockResolvedValue(undefined),
  };
});
import { updateSetting, getSettings, DEFAULT_SETTINGS } from '@core/storage';
import { SettingsTab } from '../../src/popup/settings-tab';

beforeEach(async () => {
  vi.useFakeTimers();
  document.body.innerHTML =
    '<select id="documentTheme"><option value="default">Default</option><option value="catppuccin-pitch-black">Catppuccin Pitch Black</option></select><select id="language"><option value="auto">Auto</option></select><select id="theme"><option value="light">Light</option></select><select id="codeBlockDisplay"><option value="scroll">Scroll</option></select>';
  chrome.storage.local.onChanged = chrome.storage.onChanged;
  vi.mocked(updateSetting).mockClear();
  await new SettingsTab(document.body).initialize();
});
afterEach(() => {
  vi.mocked(getSettings).mockResolvedValue(DEFAULT_SETTINGS);
  document.body.innerHTML = '';
  vi.clearAllTimers();
  vi.useRealTimers();
});

function change(id: string, value: string): void {
  const select = document.querySelector<HTMLSelectElement>(`#${id}`);
  if (!select) throw new Error(`Missing ${id}`);
  const option = document.createElement('option');
  option.value = value;
  select.add(option);
  select.value = value;
  select.dispatchEvent(new Event('change'));
}

describe('settings-tab select narrowing', () => {
  it.each([
    ['language', 'constructor'],
    ['language', 'unknown'],
    ['theme', 'other'],
    ['documentTheme', 'other'],
    ['codeBlockDisplay', 'other'],
  ])('rejects invalid %s selection %s', async (key, value) => {
    change(key, value);
    await Promise.resolve();
    expect(updateSetting).not.toHaveBeenCalled();
  });

  it.each([
    ['language', 'vi'],
    ['theme', 'dark'],
    ['documentTheme', 'catppuccin-pitch-black'],
    ['documentTheme', 'default'],
  ])('saves valid %s selection %s', async (key, value) => {
    change(key, value);
    await vi.waitFor(() => expect(updateSetting).toHaveBeenCalledExactlyOnceWith(key, value));
  });

  it('loads the saved document theme when the popup opens', async () => {
    vi.mocked(getSettings).mockResolvedValue({
      ...DEFAULT_SETTINGS,
      documentTheme: 'catppuccin-pitch-black',
    });
    await new SettingsTab(document.body).initialize();
    expect(document.querySelector<HTMLSelectElement>('#documentTheme')!.value).toBe(
      'catppuccin-pitch-black'
    );
  });

  it('saves a valid nested display setting', async () => {
    change('codeBlockDisplay', 'wrap');
    await vi.waitFor(() =>
      expect(updateSetting).toHaveBeenCalledExactlyOnceWith('displaySettings', {
        codeBlockDisplay: 'wrap',
      })
    );
  });
});

describe('settings-tab TOC control', () => {
  async function openPopup(response: unknown): Promise<HTMLInputElement> {
    document.body.innerHTML = '<input type="checkbox" id="tocVisible">';
    vi.mocked(chrome.tabs.query).mockResolvedValue([{ id: 7 }] as never);
    vi.mocked(chrome.tabs.sendMessage).mockReset();
    if (response instanceof Error) vi.mocked(chrome.tabs.sendMessage).mockRejectedValue(response);
    else vi.mocked(chrome.tabs.sendMessage).mockResolvedValue(response as never);
    vi.mocked(updateSetting).mockClear();
    await new SettingsTab(document.body).initialize();
    return document.querySelector<HTMLInputElement>('#tocVisible')!;
  }

  it('shows the active page TOC state instead of a stored setting', async () => {
    vi.mocked(getSettings).mockResolvedValue({
      ...DEFAULT_SETTINGS,
      tocVisible: true,
    } as typeof DEFAULT_SETTINGS);
    const checkbox = await openPopup({ visible: false });
    expect(chrome.tabs.sendMessage).toHaveBeenCalledWith(7, { type: 'markview:getTocVisible' });
    expect(checkbox.checked).toBe(false);
    expect(checkbox.disabled).toBe(false);
  });

  it('toggles the TOC on the active page without saving a setting', async () => {
    const checkbox = await openPopup({ visible: false });
    checkbox.checked = true;
    checkbox.dispatchEvent(new Event('change'));
    await vi.waitFor(() =>
      expect(chrome.tabs.sendMessage).toHaveBeenCalledWith(7, {
        type: 'markview:setTocVisible',
        visible: true,
      })
    );
    expect(updateSetting).not.toHaveBeenCalled();
  });

  it('disables the control when the active tab is not a MarkView page', async () => {
    const checkbox = await openPopup(new Error('Receiving end does not exist'));
    expect(checkbox.checked).toBe(false);
    expect(checkbox.disabled).toBe(true);
  });
});
