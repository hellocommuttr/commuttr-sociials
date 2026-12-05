import type { CardSpec, RideOption, ShowdownCard, SpotlightCard, TipCard } from '../types.ts';
import { brand, logoDataUri, palettes } from './brand.ts';

export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1350;

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Plain glyphs, never an operator's logo (Commuttr is not affiliated with any of them).
const icons = {
  train: `<svg viewBox="0 0 24 24" width="44" height="44" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 11h14M9 21l1.5-4M15 21l-1.5-4"/><circle cx="9" cy="14" r=".6" fill="currentColor"/><circle cx="15" cy="14" r=".6" fill="currentColor"/></svg>`,
  bus: `<svg viewBox="0 0 24 24" width="44" height="44" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="15" rx="3"/><path d="M4 11h16M7 18v2.5M17 18v2.5"/><circle cx="8" cy="14.5" r=".6" fill="currentColor"/><circle cx="16" cy="14.5" r=".6" fill="currentColor"/></svg>`,
  check: `<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`,
  arrow: `<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`,
};

function shell(card: CardSpec, body: string, appUrl: string): string {
  const p = palettes[card.theme];
  const badge = card.badge ? `<div class="badge">${esc(card.badge)}</div>` : '';
  return `<!doctype html><html><head><meta charset="utf-8">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=block" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:${CARD_WIDTH}px;height:${CARD_HEIGHT}px}
body{background:${p.page};color:${p.text};font-family:Inter,'Segoe UI',Roboto,Arial,sans-serif;-webkit-font-smoothing:antialiased;overflow:hidden;position:relative}
.frame{position:absolute;inset:0;padding:72px 76px 64px;display:flex;flex-direction:column}
.top{display:flex;align-items:center;justify-content:space-between}
.mark{display:flex;align-items:center;gap:18px;font-weight:800;font-size:34px;letter-spacing:-0.5px}
.logo{width:68px;height:68px;border-radius:18px;background:${brand.ink};display:flex;align-items:center;justify-content:center}
.logo img{width:50px;height:50px}
.eyebrow{background:${p.pill};color:${p.pillText};font-weight:700;font-size:24px;padding:14px 26px;border-radius:999px;letter-spacing:.2px}
h1{font-weight:900;font-size:78px;line-height:1.04;letter-spacing:-2.4px;margin-top:64px;max-width:900px}
.badge{display:inline-block;align-self:flex-start;margin-top:30px;background:${brand.orange};color:#fff;font-weight:800;font-size:30px;padding:14px 28px;border-radius:999px}
.muted{color:${p.muted}}
.card{background:${p.card};border:2px solid ${p.border};border-radius:32px;box-shadow:${p.shadow}}
.grow{flex:1}
.foot{display:flex;align-items:center;justify-content:space-between;gap:24px;margin-top:28px}
.cta{display:flex;align-items:center;gap:14px;white-space:nowrap;background:${p.pill};color:${p.pillText};font-weight:700;font-size:28px;padding:20px 30px;border-radius:999px}
.cta b{color:${brand.orange};font-weight:800}
.note{font-size:19px;line-height:1.35;color:${p.muted};max-width:330px;text-align:right}
.track{position:absolute;right:-70px;top:150px;width:380px;height:380px;opacity:${card.theme === 'obsidian' ? '.16' : '.11'}}
</style></head><body>
<svg class="track" viewBox="0 0 420 420" fill="none"><path d="M20 400 C 120 400, 140 220, 230 200 S 380 120, 400 20" stroke="${brand.orange}" stroke-width="14" stroke-linecap="round"/><circle cx="20" cy="400" r="22" fill="${brand.orange}"/><circle cx="230" cy="200" r="16" fill="${p.page}" stroke="${brand.orange}" stroke-width="10"/><circle cx="400" cy="20" r="22" fill="${brand.orange}"/></svg>
<div class="frame">
  <div class="top">
    <div class="mark"><div class="logo"><img src="${logoDataUri}"></div>Commuttr</div>
    <div class="eyebrow">${esc(card.eyebrow)}</div>
  </div>
  <h1>${esc(card.headline)}</h1>
  ${badge}
  ${body}
  <div class="foot">
    <div class="cta">${icons.arrow}<span>Plan yours at <b>${esc(appUrl)}</b></span></div>
    ${card.kind === 'showdown' ? `<div class="note">${esc(card.footnote)}</div>` : ''}
  </div>
</div></body></html>`;
}

function rideRow(o: RideOption, tags: string[], theme: CardSpec['theme']): string {
  const p = palettes[theme];
  const tagHtml = tags
    .map((t) => `<span style="background:${brand.orange};color:#fff;font-weight:800;font-size:20px;padding:8px 16px;border-radius:999px">${esc(t)}</span>`)
    .join('');
  const noFare = o.fareCents == null;
  return `<div class="card" style="padding:34px 36px;display:flex;align-items:center;gap:30px;${tags.length ? `border-color:${brand.orange}` : ''}">
    <div style="width:88px;height:88px;border-radius:24px;background:${p.soft};display:flex;align-items:center;justify-content:center;color:${p.text};flex:none">${icons[o.mode]}</div>
    <div style="flex:1;min-width:0">
      <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
        <span style="font-weight:800;font-size:34px;letter-spacing:-.5px">${esc(o.operator)}</span>${tagHtml}
      </div>
      <div class="muted" style="font-size:24px;margin-top:6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(o.line)} · ${esc(o.departs)} → ${esc(o.arrives)}</div>
    </div>
    <div style="text-align:right;flex:none">
      <div style="font-weight:900;font-size:52px;letter-spacing:-1.5px;line-height:1">${o.minutes}<span style="font-size:26px;font-weight:700"> min</span></div>
      <div style="margin-top:10px;font-weight:700;font-size:${noFare ? 20 : 26}px;${noFare ? `background:${p.soft};padding:6px 14px;border-radius:999px;color:${p.muted}` : ''}">${esc(o.fareText)}</div>
    </div>
  </div>`;
}

function showdown(card: ShowdownCard): string {
  const priced = card.options.filter((o) => o.fareCents != null);
  const cheapest = priced.length > 1 ? Math.min(...priced.map((o) => o.fareCents!)) : null;
  const fastest = card.options.length > 1 ? Math.min(...card.options.map((o) => o.minutes)) : null;
  const rows = card.options
    .map((o) => {
      const tags: string[] = [];
      if (fastest != null && o.minutes === fastest) tags.push('Fastest');
      if (cheapest != null && o.fareCents === cheapest) tags.push('Cheapest');
      return rideRow(o, tags, card.theme);
    })
    .join('');
  return `<div class="grow" style="display:flex;flex-direction:column;justify-content:center;gap:22px;margin-top:40px">
    <div style="display:flex;align-items:center;gap:16px;font-weight:700;font-size:28px" class="muted">
      <span>${esc(card.from)}</span><span style="color:${brand.orange}">${icons.arrow}</span><span>${esc(card.to)}</span>
      <span style="margin-left:auto;font-size:24px">${esc(card.dayLabel)}</span>
    </div>
    ${rows}
  </div>`;
}

function listCard(card: TipCard | SpotlightCard): string {
  const p = palettes[card.theme];
  const items = card.points
    .map((pt, i) => {
      const marker =
        card.kind === 'tip'
          ? `<div style="width:56px;height:56px;border-radius:999px;background:${brand.orange};color:#fff;font-weight:900;font-size:28px;display:flex;align-items:center;justify-content:center;flex:none">${i + 1}</div>`
          : `<div style="width:56px;height:56px;border-radius:999px;background:${p.soft};color:${brand.orange};display:flex;align-items:center;justify-content:center;flex:none">${icons.check}</div>`;
      return `<div style="display:flex;align-items:center;gap:24px;font-size:32px;font-weight:600;line-height:1.25">${marker}<span>${esc(pt)}</span></div>`;
    })
    .join('');
  return `<div class="grow" style="display:flex;flex-direction:column;justify-content:center;margin-top:36px">
    <p class="muted" style="font-size:34px;line-height:1.4;font-weight:500;max-width:880px">${esc(card.body)}</p>
    ${card.points.length ? `<div class="card" style="margin-top:44px;padding:40px 40px;display:flex;flex-direction:column;gap:30px">${items}</div>` : ''}
  </div>`;
}

export function cardHtml(card: CardSpec, appUrl: string): string {
  const body = card.kind === 'showdown' ? showdown(card) : listCard(card);
  return shell(card, body, appUrl);
}
