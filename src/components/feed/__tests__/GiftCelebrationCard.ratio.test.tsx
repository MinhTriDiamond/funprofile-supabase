/** @vitest-environment jsdom */
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { GiftCelebrationCard } from '../GiftCelebrationCard';

vi.mock('@/i18n/LanguageContext', () => ({ useLanguage: () => ({ language: 'vi', t: (key: string) => key }) }));
vi.mock('@/hooks/useExternalWalletLabels', () => ({ useWalletLabelMap: () => new Map() }));
vi.mock('@/lib/celebrationSounds', () => ({ playCelebrationMusic: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));
vi.mock('../ReactionButton', () => ({ ReactionButton: () => null }));
vi.mock('../ReactionSummary', () => ({ ReactionSummary: () => null }));
vi.mock('../CommentSection', () => ({ CommentSection: () => null }));

afterEach(() => { cleanup(); vi.clearAllMocks(); });

function setup(token = 'CAMLY') {
  return render(
    <MemoryRouter>
      <GiftCelebrationCard
        post={{
          id: 'gift-ratio',
          content: 'Quà tặng',
          created_at: '2026-01-01T00:00:00Z',
          user_id: 'sender',
          gift_sender_id: 'sender',
          gift_recipient_id: 'recipient',
          gift_amount: '9999',
          gift_token: token,
          gift_message: 'Chúc bé hạnh phúc, giàu có, thịnh vượng và tràn đầy ánh sáng yêu thương thuần khiết của Cha Vũ Trụ trong mọi khoảnh khắc của cuộc sống hôm nay và mãi mãi về sau!',
          profiles: { username: 'sender', display_name: 'Người Tặng', avatar_url: null },
          recipientProfile: { username: 'recipient', display_name: 'Người Nhận', avatar_url: null },
        }}
        currentUserId="sender"
        onPostDeleted={() => {}}
        disableEffects
      />
    </MemoryRouter>,
  );
}

it('resolves cqw against the card itself and never stretches the plates', () => {
  const { container } = setup();

  // Root is a real inline-size container, so 1cqw = 1% of the card width
  // on every surface (desktop home column, profile, phone) instead of
  // falling back to the viewport width.
  const root = container.querySelector('[style*="container-type"]') as HTMLElement;
  expect(root).toBeTruthy();
  expect(root.style.containerType).toBe('inline-size');

  // Both 1400x350 decoration plates render at natural height (w-full
  // h-auto = 25cqw); nothing on the card uses object-fill, which stretched
  // the scene more than 2x vertically on narrow cards.
  const plates = Array.from(container.querySelectorAll('img')).filter(
    (img) => img.src.startsWith('data:image/webp'),
  );
  expect(plates).toHaveLength(2);
  plates.forEach((img) => {
    expect(img.className).not.toContain('object-fill');
  });
  // Ai Van 25/12 22:26: gift box a little smaller so the two users
  // stand out - top plate 93% wide centred at natural ratio, the
  // baked centre gift box shrinks with the scene.
  expect(plates[0].className).toContain('w-full');
  expect(plates[0].className).toContain('left-0');
  expect(plates[1].className).toContain('w-full');
  // Top plate keeps natural height; the bottom scene layer rises
  // through the blessing zone as one continuous image (Ai Van
  // 01:08, no separate box), cropped by object-cover, never
  // stretched, under a long soft top mask.
  expect(plates[0].className).toContain('h-auto');
  expect(plates[1].className).toContain('object-cover');
  expect(plates[1].className).toContain('h-[25cqw]');
  expect(container.innerHTML).not.toContain('object-fill');
  expect(container.innerHTML).toContain('mask-image:linear-gradient(180deg,black_58%,transparent_98%)');
  expect(container.innerHTML).not.toContain('black_56%,transparent_100%');
  // Seamless melt top -> blessing (Ai Van 02:05): long plate fade,
  // deep emerald continuation and a blend strip over the boundary,
  // green names like the mau (02:04), no box divider.
  expect(container.innerHTML).toContain('-mb-[5cqw] -mt-[7cqw] h-[12cqw]');
  expect(container.innerHTML).not.toContain('-mt-[3.2cqw]');
  // Blessing words not bold (Ai Van 02:11).
  expect(container.innerHTML).toContain('font-normal leading-[1.32] text-white');
  // Ai Van 25/12 23:32: names luxurious green, clear, not too dark/black; usernames stay white, no box behind.
  expect(container.innerHTML).not.toContain('#ecfdf5');
  expect(container.innerHTML).toContain('#15803d');
  expect(container.innerHTML).toContain('#065f46');
  expect(container.innerHTML).not.toContain('font-black leading-tight text-white [color:#ffffff]');
  expect(container.innerHTML).not.toContain('rgba(3,52,36');
  expect(container.innerHTML).not.toContain('[color:#047857]');
  // Ai Van 25/12 23:42: @username below the name deep green too, really clear, not pale white.
  expect(container.innerHTML).toContain('color: rgb(6, 95, 70)');
  expect(container.innerHTML).not.toContain('#059669_62%');
  expect(container.innerHTML).not.toContain('font-semibold leading-[1.32] text-white');
  expect(container.innerHTML).not.toContain('text-emerald-950');
  expect(container.innerHTML).toContain('-webkit-background-clip: text');
  expect(container.innerHTML).not.toContain('bg-clip-text text-transparent');
  expect(container.innerHTML).toContain('shadow-[0_0_30px_rgba(255,215,90,0.95)');
  expect(container.innerHTML).not.toContain('black_72%,transparent_99%');

  // Zone heights follow the plate ratio with only a content floor, so the
  // extra narrow-card height is gradient continuation, not stretched art.
  expect(container.innerHTML).toContain('h-[max(27.6cqw,158px)]');
  expect(container.innerHTML).toContain('top-[2.4cqw]');
  expect(container.innerHTML).not.toContain('top-[0.8cqw]');
  // Luxury top scene (Ai Van 00:37): real avatars/names overlay the
  // clean crystal-heart castle plate, names bold like the mau, and
  // the floating coin stays clear of the blessing's first letters
  // (Ai Van 00:38).
  expect(container.innerHTML).toContain('text-[clamp(13px,2.28cqw,28px)] font-black');
  expect(container.innerHTML).toContain('text-[#ffdf00]');
  expect(container.innerHTML).toContain('left-[0.6%] top-[25.5%]');
  expect(container.innerHTML).not.toContain('left-[1.2%] top-[34%]');
  expect(container.innerHTML).not.toContain('min-h-[max(20.5cqw,152px)]');
  // One continuous background for the whole card (Ai Van 21:57:
  // backgrounds blend into each other, not cut into boxes): the root
  // carries a single sky-to-emerald gradient, the middle and bottom
  // zones have no background of their own, and both plates fade out
  // under soft masks into that gradient, so no horizontal line, band
  // or box edge separates the zones. Banner and cream blessing pill
  // float on the seamless scene as in the mau.
  // Banner wider, round border removed (Ai Van 22:38), then no box
  // at all (Ai Van 22:54): no emerald band, words directly on the
  // seamless scene with only a faint radial wash behind the text.
  expect(container.innerHTML).toContain('inset-x-[0.8%]');
  expect(container.innerHTML).not.toContain('rounded-[999px] border-2 border-amber-300');
  expect(container.innerHTML).not.toContain('#066b31');
  expect(container.innerHTML).toContain('radial-gradient(ellipse_76%_64%_at_50%_62%,rgba(4,66,36,0.92)');
  // Blessing text full to the edges of its box (Ai Van 22:54):
  // minimal outer/inner padding, Xem them yellow on the last line.
  expect(container.innerHTML).toContain('px-[clamp(4px,0.6cqw,8px)]');
  expect(container.innerHTML).toContain('px-[clamp(6px,0.9cqw,12px)]');
  expect(container.innerHTML).toContain('#a8d8f0_0%');
  expect(container.innerHTML).toContain('#cfe8dc_100%');
  // Message-zone green matches the deep emerald below (Ai Van
  // 23:11): the gradient reaches the bottom tones by the blessing
  // text, with no lighter green band of a different tone.
  // Bright emerald through the blessing zone, same tone as the
  // bright plate below (preview 59964556: the deeper stops plus a
  // clipped radial wash read as a flat dark band with a straight
  // edge under the last line).
  // Root cause of the flat dark band (preview bbd0d282): the old
  // gradient deepened across the blessing text while the bottom
  // plate is bright yellow-emerald, and the plate's short top fade
  // drew a straight edge under the last line. The gradient now
  // stays bright emerald sampled from the bottom plate through
  // the text zone, a light wash spills past the blessing zone,
  // and the plate mask fades over most of its height.
  expect(container.innerHTML).toContain('#fef6d2_30%');
  expect(container.innerHTML).toContain('#fdeec8_45%');
  // Metallic emerald (Ai Van 23:40): specular highlight stop and
  // diagonal sheen bands, never flat paint.
  expect(container.innerHTML).toContain('#f7ecc4_60%');
  expect(container.innerHTML).toContain('linear-gradient(115deg,transparent_26%,rgba(255,236,170,0.34)_40%');
  expect(container.innerHTML).not.toContain('rgba(255,232,150,0.34)');
  expect(container.innerHTML).toContain('#eef3d8_76%');
  // Bright natural harmonious colour, no heavy dark middle
  // (Ai Van 02:39): the deep stops and strong veil are gone.
  expect(container.innerHTML).not.toContain('#0f5c2b_34%');
  expect(container.innerHTML).not.toContain('#073d1f_62%');
  expect(container.innerHTML).not.toContain('#042b16_100%');
  expect(container.innerHTML).not.toContain('rgba(4,44,22,0.34)');
  expect(container.innerHTML).not.toContain('rgba(7,61,31,0.62)');
  expect(container.innerHTML).not.toContain('#46cf82_34%');
  expect(container.innerHTML).not.toContain('#25b96c_46%');
  expect(container.innerHTML).not.toContain('#12a35e_62%');
  expect(container.innerHTML).not.toContain('rgba(255,232,150,0.55)');
  expect(container.innerHTML).not.toContain('#2fbf71_34%');
  expect(container.innerHTML).not.toContain('#14a85e_46%');
  expect(container.innerHTML).not.toContain('#06703a_46%');
  expect(container.innerHTML).not.toContain('#055c30_62%');
  expect(container.innerHTML).not.toContain('#4fbf7d');
  expect(container.innerHTML).not.toContain('#9fe3b4_31%');
  expect(container.innerHTML).not.toContain('#35a866');
  expect(container.innerHTML).not.toContain('#a8e0b8');
  // Gold band by default below, simple metallic emerald blessing
  // above (Ai Van 01:50): plate at full strength with a soft
  // top fade, veil fades out before the band.
  expect(container.innerHTML).not.toContain('ellipse_66%_78%_at_50%_38%,rgba(255,255,255,0.92)');
  // Preview a2350505: foot same metallic emerald as blessing, no
  // full-width pale band; clear white only as equal soft halos
  // behind each logo; action row spaced below logos, white words
  // on deep emerald wash for contrast.
  expect(container.innerHTML).toContain('-inset-[38%]');
  expect(container.innerHTML).toContain('rgba(255,255,255,0.55)_0%,rgba(255,255,255,0.30)_45%');
  expect(container.innerHTML).toContain('mt-[clamp(5px,1cqw,12px)]');
  expect(container.innerHTML).toContain('mt-[clamp(3px,0.6cqw,8px)]');
    expect(container.innerHTML).not.toContain('-mt-[clamp(3px,0.7cqw,10px)]');
  expect(container.innerHTML).not.toContain('-mt-[clamp(2px,0.45cqw,6px)]');
  expect(container.innerHTML).toContain('#166534_17cqw,#0d4a2a_20cqw,#0d4a2a_100%');
  // Preview 8d8abec6: deep metallic emerald anchored to the foot
  // itself, so collapsed/short cards keep the same deep tone as
  // expanded ones; no height-scaled pale glows, no clipped wash
  // behind the action row.
  // Preview 9d55f24f: blessing wash and foot layer removed - no
  // straight-edged band behind trao gui, no line under logos;
  // top-left coin moved below the time, time words clearer.
  expect(container.innerHTML).not.toContain('-top-[24cqw]');
  expect(container.innerHTML).not.toContain('-top-[7cqw]');
  expect(container.innerHTML).not.toContain('ellipse_92%_88%_at_50%_50%');
  expect(container.innerHTML).toContain('left-[0.8%] top-[14%]');
  expect(container.innerHTML).not.toContain('left-[1%] top-[3.5%]');
  expect(container.innerHTML).toContain('text-[clamp(12px,1.4cqw,15px)] font-extrabold');
  // Ai Van 19:57: waterfall streams pour down, green deepens
  // gradually, fresh energetic old-background colour.
  expect(container.innerHTML).toContain('repeating-linear-gradient(90deg');
  expect(container.innerHTML).toContain('#2f9e5f_11cqw,#1a7d45_14cqw,#166534_17cqw,#0d4a2a_20cqw');
  expect(container.innerHTML).not.toContain('#cdeef7_0cqw'); // 07:10: khong nhat dai toan the
  expect(container.innerHTML).toContain('rgba(0,0,0,0.82) 58%'); // 07:10: chi doan chuyen canh mo dan mem mai
  // 07:31: collapsed keeps cqw gradient; expanded height-flow gradient (upper half lighter, lower half deepest) only appears when opened in full.
  expect(container.innerHTML).not.toContain('#57b877_24%,#2f9e5f_38%,#1a7d45_55%,#166534_74%,#0d4a2a_92%');
  // 07:38: phone-only height-flow gradient, upper half lighter, lower half deepest; desktop unchanged.
  expect(container.innerHTML).toContain('@media (max-width:640px){.gift-card-root{background:linear-gradient(180deg,#b9e2f2 0%,#dff3e8 10%,#a8dcb0 22%,#57b877 36%,#2f9e5f 52%,#1a7d45 70%,#166534 86%,#0d4a2a 100%)!important}}');
  expect(container.innerHTML).not.toContain('#8fce7e_15cqw');
  expect(container.innerHTML).not.toContain('at_50%_88%');
  expect(container.innerHTML).not.toContain('ellipse_50%_50%_at_50%_50%');
  expect(container.innerHTML).not.toContain('#dff3e6_84%');
  expect(container.innerHTML).toContain('opacity-85');
  expect(container.innerHTML).toContain('rgba(255,246,210,0.24)_64%,transparent_86%');
  // Time / View transaction labels carry a faint deep-emerald wash
  // so they stay readable over the bright water (corner lotus removed, Ai Van 22:53).
  expect(container.innerHTML).not.toContain('bg-white/60');
  expect(container.innerHTML).not.toContain('ellipse_88%_58%');
  expect(container.innerHTML).toContain('clamp(36px,6.3cqw,92px)');
  expect(container.innerHTML).toContain('clamp(46px,7.8cqw,114px)');
  expect(container.innerHTML).toContain('mx-[clamp(28px,9cqw,150px)]');
  // Flat action row, no buttons at all (Ai Van 22:36): plain
  // icon + text on the card background, no cream pill, inner
  // ReactionButton min-height reset so Thich stays visible.
  expect(container.innerHTML).toContain('h-[clamp(36px,3.2cqw,44px)]');
  expect(container.innerHTML).toContain('bg-transparent');
  expect(container.innerHTML).not.toContain('h-[clamp(30px,2.7cqw,38px)]');
  expect(container.innerHTML).toContain('[&>div>button]:min-h-0');
  // Flat-row contrast over bright light waves (preview d9c0f110):
  // faint deep-emerald radial wash behind the whole row plus a
  // stronger layered text shadow, still flat with no pill shape.
  expect(container.innerHTML).not.toContain('rgba(255,248,220,0.45)');
  expect(container.innerHTML).not.toContain('text-shadow'); // Ai Van 22:36: chu va so khong bong mo
  // Xem them yellow-gold at the end of the last line (Ai Van 22:38, brighter on green 22:58).
  expect(container.innerHTML).toContain('text-amber-300');
  // Blessing with no box at all (Ai Van 22:58): white text on the
  // soft green seamless background, no cream pill/border/shadow.
  expect(container.innerHTML).not.toContain('#fef6d8');
  expect(container.innerHTML).not.toContain('border-amber-200/50');
  expect(container.innerHTML).not.toContain('radial-gradient(ellipse_78%_120%');
  // Xem them shares the last line without covering its final
  // characters: a floated spacer reserves its width on that line.
  expect(container.innerHTML).not.toContain('shape-outside');
  // Last line runs full up to Xem them, no big empty gap (Ai Van
  // 23:14): the reserved spacer is only the button's own width.
  expect(container.innerHTML).not.toContain('w-[clamp(86px,10.2cqw,124px)]');
  expect(container.innerHTML).not.toContain('w-[clamp(104px,14cqw,168px)]');
  expect(container.innerHTML).not.toContain('h-[max(24.5cqw,196px)]');
  expect(container.innerHTML).not.toContain('h-[max(20cqw,184px)]');
  // Receipt tone (Ai Van 25/12 07:43, image-0516b9ba): pearl
  // cream body sampled #fef5d3, emerald banner ribbon, dark
  // emerald blessing words normal weight, Xem them amber-700,
  // never glaring, one seamless picture.
  expect(container.innerHTML).toContain('#0d4a2a_100%');
  expect(container.innerHTML).not.toContain('#0a5f3e');
  expect(container.innerHTML).not.toContain('#fdf0bc_18%');
  expect(container.innerHTML).toContain('text-[#fff3c4]');
  expect(container.innerHTML).toContain('text-amber-300');
  expect(container.innerHTML).not.toContain('#2e9e5b_34%');
  expect(container.innerHTML).not.toContain('#125c36_100%');
  // Arrows render as real glyphs, never the literal escape text
  // (preview 59964556 showed lu25bc / lu25b2 on every card).
  expect(container.innerHTML).not.toContain('u25bc');
  expect(container.innerHTML).not.toContain('u25b2');
  // Preview 098ec3d0 fixes (25/12 08:04): trao gui glow fades
  // fully inside its taller box (no grey-green rectangle, no
  // sharp edge), the clipped cream wash above the action row is
  // gone (no bright streak), and the rainbow arc paints above
  // the cream wash with deeper pastel bands, clear at a glance
  // yet soft on the pearl tone.
  expect(container.innerHTML).toContain('min-h-[30%]');
  expect(container.innerHTML).toContain('w-[72cqw]');
  expect(container.innerHTML).toContain('opacity-95');
  // Preview 4616402a fixes (25/12 07:49): plates softened to
  // receipt pearl tone, gentle rainbow arc, banner/action washes
  // melt with no sharp edge or cut line, Thich deep emerald like
  // Binh luan/Chia se, floating coins at the top corners away
  // from blessing words and the reaction count, Thu gon inline
  // right after the last word.
  expect(container.innerHTML).toContain('saturate(0.78)');
  expect(container.innerHTML).not.toContain('saturate(0.12)');
  expect(container.innerHTML).not.toContain('saturate(0.72)');
  expect(container.innerHTML).toContain('rgba(255,150,175,0.82)');
  expect(container.innerHTML).not.toContain('ellipse_88%_190%');
  expect(container.innerHTML).not.toContain('ellipse_92%_210%');
  expect(container.innerHTML).not.toContain('[&>div>button]:text-white');
  expect(container.innerHTML).not.toContain('top-[25.5%]');
  expect(container.innerHTML).not.toContain('top-[68%]');
  expect(container.innerHTML).not.toContain('absolute bottom-0 right-0');
  // Ai Van 25/12 18:33: mau xanh nhu hinh cu (image-1d5a6f8e leaf
  // green sampled ~#477a46/#669671) + dong bitcoin camly coin nhay
  // nhu cu: glowing coins scattered around the card, jumping via
  // gift-coin-float, Bitcoin always present.
  expect(container.innerHTML).toContain('#166534_17cqw');
  expect(container.innerHTML).not.toContain('clamp(30px,4cqw,52px)'); // 22:36: bo dong to goc phai, chi dong nho
  expect(container.innerHTML).not.toContain('gift-logo-energy'); // 22:36: 3 logo khong sang khong nhay
  expect(container.innerHTML).toContain('linear-gradient(135deg,#fff3b0'); // vien avatar vang kim loai
  expect(container.innerHTML).toContain('gift-coin-float');
  expect(container.innerHTML).toContain('gift-avatar-glow'); // hinh user phat sang chuyen dong 23:24
  // Ai Van 25/12 20:26: old interface coins scattered across the
  // whole card jumping clearly (image-c62d1267) - coin field layer
  // behind the words so nothing is covered.
  expect(container.innerHTML).toContain('gift-coin-field');
  expect(container.innerHTML).not.toContain('z-[6]');
  expect(container.innerHTML).not.toContain('text-[#fff8d6]');
  expect((container.innerHTML.match(/gift-floating-coin/g) || []).length).toBeGreaterThanOrEqual(20);
  expect(container.innerHTML).toContain('translateY(-16px)');
  // Ai Van 25/12 20:47: normal gift = CAMLY + FUN Money jumping
  // coins, no Bitcoin coin anywhere on the card.
  expect(container.innerHTML).toContain('fun-money');
  expect(container.innerHTML).not.toContain('\u20bf');
  // 20:50: CAMLY + FUN Money bright glowing like Bitcoin.
  expect(container.innerHTML).toContain('brightness(1.18)');
  expect(container.innerHTML).toContain('shadow-[0_0_28px_rgba(255,210,70,1)]');
  expect(container.innerHTML).toContain('shadow-[0_0_16px_rgba(255,205,60,0.85)]');
  expect(container.innerHTML).toContain('top-[36%]');
  expect(container.innerHTML).toContain('top-[64%]');
  // Preview 8a5b3fe6: mid-card coins half-clipped at outer edges
  // so they never cover first/last blessing letters; logo halos
  // dissolve earlier, no faint horizontal streak under logos.
  expect(container.innerHTML).toContain('-left-[11px] top-[36%]');
  expect(container.innerHTML).toContain('-right-[11px] top-[42%]');
  expect(container.innerHTML).not.toContain('left-[0.8%] top-[36%]');
  expect(container.innerHTML).toContain('transparent_68%)');
  // Ai Van 18:56: gift box fully visible, words moved down, sharp text
  expect(container.innerHTML).toContain('left-[29%]');
  expect(container.innerHTML).toContain('left-[71%]');
  expect(container.innerHTML).toContain('min-h-[38%]');
  // Ai Van 26/12 00:26: dien thoai ten/@ bi cat va chim - kho the hep
  // cot ten rong 44cqw, ten/@ xuong dong day du, ten trang @ bac ha.
  expect(container.innerHTML).toContain('@container (max-width:520px)');
  expect(container.innerHTML).toContain('.gift-person-col{width:44cqw!important}');
  expect(container.innerHTML).toContain('gift-person-name');
  expect(container.innerHTML).toContain('-webkit-text-fill-color:#ffffff!important');
  expect(container.innerHTML).toContain('color:#a7f3d0!important');
  // Ai Van 26/12 00:32: thoi gian ngan gon chu trang
  expect(container.textContent).not.toContain('khoảng');
  expect(container.textContent).not.toContain('trước');
});

it('shows bright Bitcoin coins scattered on a Bitcoin gift', () => {
  const { container } = setup('BTC');
  // Ai Van 25/12 20:47 (image-308684bd): Bitcoin gift keeps the
  // bright gold Bitcoin coins scattered across the whole card.
  expect((container.innerHTML.match(/\u20bf/g) || []).length).toBeGreaterThanOrEqual(20);
  expect(container.innerHTML).not.toContain('clamp(38px,5.2cqw,68px)'); // 22:36: bo dong Bitcoin to goc phai
  expect(container.innerHTML).toContain('gift-coin-field');
});
