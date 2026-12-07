/** @vitest-environment jsdom */
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { DonationReceivedCard } from '../DonationReceivedCard';
vi.mock('@/i18n/LanguageContext', () => ({ useLanguage: () => ({language: 'vi', t: (key: string) => key}) }));
vi.mock('../DonationCelebration', () => ({ DonationCelebration: () => null }));
vi.mock('../RichTextOverlay', () => ({ RichTextOverlay: () => null }));
vi.mock('@/lib/celebrationSounds', () => ({playCelebrationMusic: vi.fn(), stopCelebrationMusic: vi.fn()}));
afterEach(cleanup);
it('renders the actual gift receipt with paragraphs and emphasis, without forced italics or raw markers', () => {
  render(<MemoryRouter><DonationReceivedCard isOpen onClose={() => {}} data={{id: 'receipt', amount: '5', tokenSymbol: 'USDT', senderId: 'sender', senderUsername: 'sender', recipientUsername: 'recipient', txHash: '0x123', createdAt: '2026-12-07T00:00:00Z', message: 'Chúc mừng!\n\n🎁 **5 USDT**\nChúc **Lê Thảo** bình an.'}} /></MemoryRouter>);
  const strong = screen.getByText('5 USDT', {selector: 'strong'});
  expect(screen.getByText('Lê Thảo').tagName).toBe('STRONG');
  const content = strong.parentElement!;
  expect(content.textContent).toBe('Chúc mừng!\n\n🎁 5 USDT\nChúc Lê Thảo bình an.');
  expect(content.className).toContain('whitespace-pre-wrap');
  expect(content.closest('.italic')).toBeNull();
  expect(content.parentElement?.className).toContain('text-left');
  expect(content.textContent).not.toContain('**');
});
