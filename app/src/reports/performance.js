// A creator's performance report for a period, only from what's saved: social checks, published content and its results.
// What isn't known is said, never counted as zero. Money and private notes are never part of it.
import { METRICS as RESULTS, campaignTitle, isCancelled, pieceTitle, totals } from '../crm/campaigns.js';
import { formatDate } from '../calendar.js';
import { plural } from '../data.js';
import { METRICS, PLATFORMS, fullName, growth, known, numberOr, snapshotsOf } from '../talent/model.js';

const day = (date) => formatDate(date, { month: 'short', day: 'numeric', year: 'numeric' });
const inside = (date, from, to) => !!date && date >= from && date <= to;

/** { platforms, pieces, results, gaps, empty } */
export function performance(creator, { analytics = [], campaigns = [], deliverables = [] }, from, to) {
  const platforms = PLATFORMS.flatMap((platform) => {
    const checks = snapshotsOf(analytics, creator.id, platform).filter((s) => s.date <= to);
    const last = checks.at(-1);
    if (!last || last.date < from) return [];
    const first = checks.filter((s) => s.date <= from).at(-1) || checks[0]; // where the period began
    const compared = first.id !== last.id;
    const rows = METRICS.filter(([key]) => known(last[key])).map(([key, label]) => ({ key, label, before: compared ? first[key] : '', now: last[key], change: compared ? growth(first[key], last[key]) : null }));
    return rows.length ? [{ platform, first: compared ? first.date : '', last: last.date, rows }] : [];
  });
  const own = new Map(campaigns.filter((c) => c.creatorId === creator.id).map((c) => [c.id, c]));
  const pieces = deliverables
    .filter((p) => own.has(p.campaignId) && !isCancelled(p) && inside(p.publishedOn, from, to))
    .sort((a, b) => a.publishedOn.localeCompare(b.publishedOn))
    .map((p) => ({ id: p.id, title: pieceTitle(p), campaign: campaignTitle(own.get(p.campaignId)), on: p.publishedOn, url: p.url, piece: p, results: RESULTS.filter(([key]) => known(p.metrics?.[key])).map(([key, label]) => ({ label, value: Number(p.metrics[key]) })) }));
  const sums = totals(pieces.map((p) => p.piece));
  const results = RESULTS.filter(([key]) => sums[key] && key !== 'reach') // adding up reach counts the same people twice
    .map(([key, label]) => ({ label, total: sums[key].total, from: sums[key].from }));
  const without = pieces.filter((p) => !p.results.length).length;
  const gaps = [
    !platforms.length && 'No social numbers were checked in this period.',
    ...platforms.filter((p) => !p.first).map((p) => `${p.platform} was only checked once, so there’s no growth to show.`),
    without && `${plural(without, 'published piece')} without results yet.`,
  ].filter(Boolean);
  return { platforms, pieces, results, gaps, empty: !platforms.length && !pieces.length };
}

const unit = (key, value) => (key === 'engagementRate' ? `${value}%` : numberOr(value));
/** "+1,200 (+3.4%)" */
export function changeText({ key, change }) {
  if (!change) return '';
  const sign = change.amount > 0 ? '+' : change.amount < 0 ? '−' : '';
  const size = Math.abs(change.amount).toLocaleString('en-US');
  if (!change.amount) return 'no change';
  return key === 'engagementRate' ? `${sign}${size} points` : `${sign}${size}${change.percent === null ? '' : ` (${sign}${Math.abs(change.percent)}%)`}`;
}
export const valueText = ({ key, now }) => unit(key, now);

/** The report as Markdown, ready to copy, save or send after reading it. `words` is what Isabelle adds at the top. */
export function performanceText(creator, report, from, to, words = '') {
  const lines = [`# ${fullName(creator)}: performance, ${day(from)} to ${day(to)}`, ''];
  if (words.trim()) lines.push(words.trim(), '');
  for (const p of report.platforms) {
    lines.push(`## ${p.platform}`, '', p.first ? `From ${day(p.first)} to ${day(p.last)}.` : `Checked on ${day(p.last)}.`, '');
    for (const row of p.rows) lines.push(`- ${row.label}: ${valueText(row)}${row.change ? `, ${changeText(row)}` : ''}`);
    lines.push('');
  }
  if (report.pieces.length) {
    lines.push('## Brand content published', '');
    for (const p of report.pieces) lines.push(`- ${day(p.on)}: ${p.title}, ${p.campaign}. ${p.results.length ? p.results.map((r) => `${r.label}: ${r.value.toLocaleString('en-US')}`).join(', ') : 'Results not in yet'}.${p.url ? ` ${p.url}` : ''}`);
    lines.push('');
  }
  if (report.results.length) {
    lines.push('## All content together', '');
    for (const r of report.results) lines.push(`- ${r.label}: ${r.total.toLocaleString('en-US')}${r.from < report.pieces.length ? ` (from ${r.from} of ${plural(report.pieces.length, 'piece')})` : ''}`);
    lines.push('');
  }
  if (report.gaps.length) lines.push('## What isn’t known', '', ...report.gaps.map((g) => `- ${g}`), '');
  return `${lines.join('\n').trim()}\n`;
}
