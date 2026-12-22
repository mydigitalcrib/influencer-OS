// Influencer pricing rules. The agency and its rates are made up: round example figures, not a real rate card.

export const PRICING_CALCULATOR_PAGE = 'https://academy.mydigitalcrib.example/influencer-pricing-calculator';

/** Recommended rate = average views ÷ 1,000 × the platform's rate (in pounds). */
export const PLATFORMS = [
  { key: 'viewsInstagram', name: 'Instagram', short: 'IG', perThousand: 50, tone: 'instagram' },
  { key: 'viewsTiktok', name: 'TikTok', short: 'TT', perThousand: 40, tone: 'tiktok' },
  { key: 'viewsYoutube', name: 'YouTube', short: 'YT', perThousand: 100, tone: 'youtube' },
];

const gbp = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' });
const gbpRounded = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', maximumFractionDigits: 0 });

export const formatGBP = (amount, rounded = false) => (rounded ? gbpRounded : gbp).format(amount);

/** Returns the recommended rate in pounds, or null when there's no valid view count. */
export function rateFor(views, perThousand) {
  if (views === '' || views == null) return null;
  const n = Number(views);
  return Number.isFinite(n) && n >= 0 ? (n / 1000) * perThousand : null;
}

/** Short summary like "IG £617 · TT £494", or '' when no views are entered. */
export function rateSummary(values) {
  return PLATFORMS.map((p) => {
    const rate = rateFor(values[p.key], p.perThousand);
    return rate === null ? null : `${p.short} ${formatGBP(rate, true)}`;
  })
    .filter(Boolean)
    .join(' · ');
}
