/** @vitest-environment jsdom */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AvatarCropper } from '../AvatarCropper';

vi.mock('@/i18n/LanguageContext', () => ({
  useLanguage: () => ({ t: (key: string) => key }),
}));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock('react-easy-crop', () => ({
  default: ({ onCropComplete }: { onCropComplete: (area: object, pixels: object) => void }) => (
    <button
      onClick={() =>
        onCropComplete(
          { x: 0, y: 0, width: 100, height: 100 },
          { x: 0, y: 0, width: 400, height: 400 },
        )
      }
    >
      set-crop-area
    </button>
  ),
}));

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class {
    observe() {}
    unobserve() {}
    disconnect() {}
  });
  class FakeImage {
    crossOrigin = '';
    private listeners: Record<string, () => void> = {};
    addEventListener(event: string, handler: () => void) {
      this.listeners[event] = handler;
    }
    set src(_value: string) {
      queueMicrotask(() => this.listeners.load?.());
    }
  }
  vi.stubGlobal('Image', FakeImage);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    drawImage: vi.fn(),
  } as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(
    (callback: BlobCallback) => callback(new Blob(['cropped'], { type: 'image/jpeg' })),
  );
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('keeps the dialog open with the error in place when saving fails, then retries', async () => {
  const onCropComplete = vi
    .fn()
    .mockRejectedValueOnce(new Error('Không kết nối được máy chủ, vui lòng thử lại'))
    .mockResolvedValueOnce(undefined);
  render(
    <AvatarCropper image="data:image/jpeg;base64,x" onCropComplete={onCropComplete} onCancel={vi.fn()} />,
  );

  fireEvent.click(screen.getByText('set-crop-area'));
  fireEvent.click(screen.getByText('applyAction'));

  // The failure is shown inside the dialog instead of vanishing with it.
  expect(await screen.findByRole('alert')).toBeTruthy();
  expect(screen.getByText('Không kết nối được máy chủ, vui lòng thử lại')).toBeTruthy();
  expect(onCropComplete).toHaveBeenCalledTimes(1);

  // The same crop can be retried without choosing the photo again.
  fireEvent.click(screen.getByText('applyAction'));
  await waitFor(() => expect(onCropComplete).toHaveBeenCalledTimes(2));
  await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
});

it('shows the saving state while the save is still in flight', async () => {
  let finishSave: () => void = () => {};
  const onCropComplete = vi.fn(
    () => new Promise<void>((resolve) => { finishSave = resolve; }),
  );
  render(
    <AvatarCropper image="data:image/jpeg;base64,x" onCropComplete={onCropComplete} onCancel={vi.fn()} />,
  );

  fireEvent.click(screen.getByText('set-crop-area'));
  fireEvent.click(screen.getByText('applyAction'));

  expect(await screen.findByText('savingImageBtn')).toBeTruthy();
  finishSave();
  await waitFor(() => expect(onCropComplete).toHaveBeenCalledTimes(1));
});
