import { useEffect, useState, useMemo } from 'react';
import confetti from 'canvas-confetti';
import funMoneyCoin from '@/assets/tokens/fun-money-coin.png';

const RAINBOW_COLORS = [
  '#FFD700', '#FFEA00', '#FFFFFF',
  '#FFF700', '#FFFF00', '#FFFFFF',
  '#FFE100', '#FFFFFF', '#FFED4A',
];

interface DonationCelebrationProps {
  isActive: boolean;
  showRichText?: boolean;
  celebrationId?: string;
}

export const DonationCelebration = ({ isActive, showRichText = false, celebrationId }: DonationCelebrationProps) => {
  const [isAnimating, setIsAnimating] = useState(false);

  const richItems = useMemo(() => 
    [...Array(15)].map((_, i) => ({
      left: `${5 + Math.random() * 90}%`,
      top: `${5 + Math.random() * 85}%`,
      color: RAINBOW_COLORS[i % RAINBOW_COLORS.length],
      delay: `${Math.random() * 3}s`,
      duration: `${3 + Math.random() * 2}s`,
      size: ['text-2xl', 'text-3xl', 'text-4xl'][Math.floor(Math.random() * 3)],
      rotation: Math.random() * 40 - 20,
    })), []);

  useEffect(() => {
    setIsAnimating(false);
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (!isActive || document.hidden || motion.matches) return;

    // Own the canvas so cleanup never resets another card/feed's particles.
    const canvas = document.createElement('canvas');
    canvas.className = 'fixed inset-0 w-full h-full pointer-events-none z-[9998]';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(canvas);
    const fire = confetti.create(canvas, { resize: true, disableForReducedMotion: true });
    const deadline = Date.now() + 8_000;
    const timers: ReturnType<typeof setTimeout>[] = [];
    let stopped = false;
    const stop = () => {
      if (stopped) return;
      stopped = true;
      timers.forEach(clearTimeout);
      fire.reset();
      canvas.remove();
      setIsAnimating(false);
    };
    const canFire = () => {
      if (stopped) return false;
      if (Date.now() >= deadline || document.hidden || motion.matches) {
        stop();
        return false;
      }
      return true;
    };
    const fireConfetti = () => {
      if (!canFire()) return;
      const common = { colors: RAINBOW_COLORS, ticks: 150, disableForReducedMotion: true };
      const mobile = window.innerWidth < 768;
      fire({ ...common, particleCount: mobile ? 15 : 45, spread: 80, origin: { x: 0.15, y: 0.6 } });
      fire({ ...common, particleCount: mobile ? 15 : 45, spread: 80, origin: { x: 0.85, y: 0.6 } });
      fire({ ...common, particleCount: mobile ? 10 : 30, spread: 120, origin: { x: 0.5, y: 0.2 }, scalar: 1.3 });
    };
    const fireFirework = () => {
      if (!canFire()) return;
      fire({
        particleCount: window.innerWidth < 768 ? 15 : 50,
        spread: 360, startVelocity: 50, gravity: 1.2, ticks: 150,
        origin: { x: 0.1 + Math.random() * 0.8, y: 0.9 + Math.random() * 0.1 },
        colors: RAINBOW_COLORS, disableForReducedMotion: true,
      });
    };
    const onVisibility = () => { if (document.hidden) stop(); };
    const onMotion = () => { if (motion.matches) stop(); };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', stop);
    motion.addEventListener('change', onMotion);
    setIsAnimating(true);
    fireConfetti();
    fireFirework();
    // Finite schedule; no interval can keep emitting while a card stays open.
    for (let ms = 1500; ms < 8000; ms += 1500) timers.push(setTimeout(fireConfetti, ms));
    for (let ms = 2500; ms < 8000; ms += 2500) timers.push(setTimeout(fireFirework, ms));
    timers.push(setTimeout(stop, 8000));
    return () => {
      stop();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', stop);
      motion.removeEventListener('change', onMotion);
    };
  }, [isActive, celebrationId]);

  if (!isActive || !isAnimating) return null;

  return (
    <div className="fixed inset-0 pointer-events-none z-[9999]">
      {/* Falling coins */}
      <div className="absolute inset-0 overflow-hidden">
        {[...Array(20)].map((_, i) => (
          <div
            key={i}
            className="absolute animate-fall"
            style={{
              left: `${Math.random() * 100}%`,
              animationDelay: `${Math.random() * 3}s`,
              animationDuration: `${3 + Math.random() * 2}s`,
            }}
          >
            <img src={funMoneyCoin} alt="FUN Money" className="w-10 h-10 animate-spin-slow" style={{ filter: 'drop-shadow(0 0 6px rgba(255, 215, 0, 0.8))' }} />
          </div>
        ))}
      </div>

      {/* Sparkles */}
      <div className="absolute inset-0">
        {[...Array(15)].map((_, i) => (
          <div
            key={`sparkle-${i}`}
            className="absolute w-2 h-2 bg-gold rounded-full animate-sparkle"
            style={{ left: `${Math.random() * 100}%`, top: `${Math.random() * 100}%`, animationDelay: `${Math.random() * 2}s` }}
          />
        ))}
      </div>

      {/* RICH rainbow text */}
      {showRichText && (
        <div className="absolute inset-0 overflow-hidden">
          {richItems.map((item, i) => (
            <span
              key={`rich-${i}`}
              className={`absolute font-extrabold ${item.size} animate-rich-float select-none`}
              style={{
                left: item.left,
                top: item.top,
                color: item.color,
                animationDelay: item.delay,
                animationDuration: item.duration,
                transform: `rotate(${item.rotation}deg)`,
                textShadow: `1px 1px 2px rgba(0,0,0,0.5), 0 0 4px ${item.color}`,
                WebkitTextStroke: `1px rgba(0,0,0,0.3)`,
              }}
            >
              RICH
            </span>
          ))}
        </div>
      )}
    </div>
  );
};
