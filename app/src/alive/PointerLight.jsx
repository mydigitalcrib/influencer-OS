// A soft light on the card under the pointer. One listener for the whole app; it never touches what a card says.
import { useEffect } from 'react';
import { prefersReducedMotion } from '../motion.jsx';

const CARDS = '.stats > button, .noteCard, .promptCard, .rosterCard, .moneyCard, .priceCard, .boardCards article, .deckCard';

export default function PointerLight() {
  useEffect(() => {
    if (prefersReducedMotion()) return undefined;
    let lit = null;
    let frame = 0;
    const off = () => {
      lit?.removeAttribute('data-lit');
      lit = null;
    };
    const move = (e) => {
      if (e.pointerType === 'touch' || frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const card = e.target.closest?.(CARDS);
        if (card !== lit) off();
        if (!card) return;
        const { left, top } = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${Math.round(e.clientX - left)}px`);
        card.style.setProperty('--my', `${Math.round(e.clientY - top)}px`);
        card.setAttribute('data-lit', '');
        lit = card;
      });
    };
    window.addEventListener('pointermove', move, { passive: true });
    document.documentElement.addEventListener('pointerleave', off);
    return () => {
      cancelAnimationFrame(frame);
      off();
      window.removeEventListener('pointermove', move);
      document.documentElement.removeEventListener('pointerleave', off);
    };
  }, []);
  return null;
}
