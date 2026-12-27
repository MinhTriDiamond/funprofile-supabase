// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { DonationReceivedCard } from '../DonationReceivedCard';
import { DonationSuccessCard } from '../DonationSuccessCard';
const saved=vi.hoisted(()=>({clone:null as HTMLElement|null}));
vi.mock('html2canvas',()=>({default:vi.fn(async(element:HTMLElement,options:{onclone:(doc:Document,element:HTMLElement)=>void})=>{saved.clone=element.cloneNode(true) as HTMLElement;options.onclone(document,saved.clone);return{toDataURL:()=> 'data:image/png;base64,AA=='};})}));
vi.mock('@/i18n/LanguageContext',()=>({useLanguage:()=>({language:'en',t:(key:string)=>key})}));
vi.mock('../DonationCelebration',()=>({DonationCelebration:()=>null}));
vi.mock('../RichTextOverlay',()=>({RichTextOverlay:()=>null}));
vi.mock('@/lib/celebrationSounds',()=>({playCelebrationMusic:vi.fn(),stopCelebrationMusic:vi.fn()}));
afterEach(()=>{cleanup();vi.restoreAllMocks();saved.clone=null;});
const data={id:'receipt-a',amount:'800',tokenSymbol:'USDT',chainId:56,senderId:'',senderUsername:'sender',recipientUsername:'recipient',createdAt:'2026-12-15T10:00:00Z',txHash:'0x'+'a'.repeat(64),lightScoreEarned:0,message:'**Chúc mừng!**\n\n'+('Một lời chúc bình an ❤️\n'.repeat(50))};
it.each([['received',DonationReceivedCard],['sent',DonationSuccessCard]] as const)('%s receipt retains transaction details and resets the message on reopen',(_name,Card)=>{
 const{rerender}=render(<MemoryRouter><Card isOpen onClose={()=>{}} data={data}/></MemoryRouter>);
 const banner=document.querySelector<HTMLElement>('[data-receipt-banner-translated]');expect(banner).toBeTruthy();expect(banner!.style.background).toBe('');expect(banner!.className).not.toContain('rounded');expect(document.querySelector('[data-receipt-code-bottom]')?.textContent).toContain('#receipt-a');
 expect(screen.getByText('TX Hash')).toBeTruthy();expect(screen.getByText('networkLabel')).toBeTruthy();expect(screen.getByText('statusLabel')).toBeTruthy();expect(screen.getByText(/15\/12\/2026/)).toBeTruthy();
 const toggle=screen.getByRole('button',{name:'giftMessageShowMore'});fireEvent.click(toggle);expect(toggle.getAttribute('aria-expanded')).toBe('true');
 const hash=screen.getByRole('link',{name:/0xaaaaaaaa/});expect(hash.getAttribute('href')).toContain(data.txHash);
 rerender(<MemoryRouter><Card isOpen={false} onClose={()=>{}} data={data}/></MemoryRouter>);
 rerender(<MemoryRouter><Card isOpen onClose={()=>{}} data={data}/></MemoryRouter>);
 expect(screen.getByRole('button',{name:'giftMessageShowMore'}).getAttribute('aria-expanded')).toBe('false');
});
it('save-image expands the clone with full message and keeps the live card collapsed',async()=>{
 vi.spyOn(HTMLAnchorElement.prototype,'click').mockImplementation(()=>{});
 render(<MemoryRouter><DonationSuccessCard isOpen onClose={()=>{}} data={data}/></MemoryRouter>);
 fireEvent.click(screen.getByRole('button',{name:'saveImageLabel'}));
 await waitFor(()=>expect(saved.clone).not.toBeNull());
 const cloned=saved.clone!.querySelector<HTMLElement>('[data-gift-message-preview]')!;
 expect(cloned.style.maxHeight).toBe('none');expect(cloned.textContent).toContain('Một lời chúc bình an');expect(saved.clone!.textContent).toContain('TX Hash');expect(saved.clone!.textContent).toContain('15/12/2026');
 expect(screen.getByRole('button',{name:'giftMessageShowMore'}).getAttribute('aria-expanded')).toBe('false');
});
