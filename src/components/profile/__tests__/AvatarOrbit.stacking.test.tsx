/** @vitest-environment jsdom */
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { AvatarOrbit } from '../AvatarOrbit';

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { functions: { invoke: vi.fn() }, from: vi.fn() },
}));
vi.mock('@/hooks/useCurrentUser', () => ({
  useCurrentUser: () => ({ userId: 'u1' }),
}));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock('@/assets/diamond-user.png', () => ({ default: 'diamond.png' }));

afterEach(() => cleanup());

it('avatar centre stacks above the orbit slots so the camera label receives taps', () => {
  const { container } = render(
    <AvatarOrbit socialLinks={[]} isOwner userId="u1">
      <div data-testid="avatar-child" />
    </AvatarOrbit>,
  );

  const centre = container.querySelector('[data-avatar-centre]') as HTMLElement;
  expect(centre).toBeTruthy();
  expect(centre.contains(container.querySelector('[data-testid="avatar-child"]'))).toBe(true);
  // Orbit wrapper is zIndex 20 with pointer-events auto on each slot;
  // the centre (holding the camera label) must sit above it.
  expect(Number(centre.style.zIndex)).toBeGreaterThan(20);
});
