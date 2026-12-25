/** @vitest-environment jsdom */
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { AvatarEditor } from '../AvatarEditor';

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { auth: { getSession: vi.fn(), refreshSession: vi.fn() }, from: vi.fn() },
}));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock('@/lib/logger', () => ({
  default: { debug: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));
vi.mock('../AvatarCropper', () => ({ AvatarCropper: () => null }));
vi.mock('@/components/ui/AvatarViewer', () => ({ AvatarViewer: () => null }));

afterEach(() => cleanup());

it('camera control is a label bound to the file input, not a programmatic click on a hidden input', () => {
  const { container } = render(
    <AvatarEditor userId="u1" username="Angel" onAvatarUpdated={vi.fn()} size="large" />,
  );

  const input = container.querySelector('input[type="file"]') as HTMLInputElement;
  expect(input).toBeTruthy();
  // display:none inputs are silently ignored by some mobile/in-app
  // browsers when clicked programmatically; the input must stay rendered.
  expect(input.className.split(' ')).not.toContain('hidden');
  expect(input.id).toBeTruthy();

  const label = container.querySelector(
    'label[aria-label="Thay đổi ảnh đại diện"]',
  ) as HTMLLabelElement;
  expect(label).toBeTruthy();
  expect(label.htmlFor).toBe(input.id);
  // The input lives inside the label and covers the whole touch target,
  // so the tap lands directly on the input (indirect htmlFor to a 1px
  // input outside the label still opened nothing on iPhone 15).
  expect(label.contains(input)).toBe(true);
  expect(input.className).toContain('inset-0');
  expect(input.className).toContain('h-full');
  expect(input.className).toContain('w-full');
  // Plain id: useId's special characters («r0» / :r0:) must not leak in.
  expect(input.id).toMatch(/^[a-zA-Z0-9_-]+$/);
  // Larger touch target on phones (avatar block is scaled 0.64 there),
  // desktop size unchanged.
  expect(label.className).toContain('w-14');
  expect(label.className).toContain('md:w-9');
  expect(label.className).toContain('z-30');
});
