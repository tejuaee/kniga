import { describe, test, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';
import { api } from '../api';
import { AppearanceCard } from './Appearance';

vi.mock('../api', () => ({ api: vi.fn(), ApiError: class extends Error {} }));
const user = vi.hoisted(() => ({ theme: 'light', christmasUnlocked: false }));
vi.mock('../auth', () => ({ useAuth: () => ({ user, refresh: vi.fn() }) }));

afterEach(() => {
  cleanup();
  user.christmasUnlocked = false;
});

/** @param {object} offer what GET /account/christmas-mode answers */
function withOffer(offer) {
  vi.mocked(api).mockImplementation(async () => ({ priceCents: 100, unlocked: false, devUnlock: false, ...offer }));
}

describe('<AppearanceCard> Christmas offer', () => {
  test('no payment provider: the buy button is off and says it is not on sale yet', async () => {
    withOffer({ checkoutAvailable: false });
    render(<AppearanceCard />);
    const buy = await screen.findByRole('button', { name: /not on sale yet/i });
    expect(buy.hasAttribute('disabled')).toBe(true);
  });

  test('payments connected: the $1 button can be pressed', async () => {
    withOffer({ checkoutAvailable: true });
    render(<AppearanceCard />);
    const buy = await screen.findByRole('button', { name: /\$1\.00/ });
    expect(buy.hasAttribute('disabled')).toBe(false);
  });
});

test('free Christmas Mode: no price or offer anywhere, and choosing the tile switches to it', async () => {
  user.christmasUnlocked = true;
  withOffer({ unlocked: true, checkoutAvailable: false });
  render(<AppearanceCard />);
  expect(screen.queryByText(/\$1/)).toBeNull();
  fireEvent.click(screen.getByRole('radio', { name: 'Christmas' }));
  await waitFor(() => expect(api).toHaveBeenCalledWith('/account/theme', 'PUT', { theme: 'christmas' }));
});
