import { readFileSync } from 'node:fs';
import type { CardSpec, RideOption, ShowdownData } from '../types.ts';
import { brand, logoDataUri, palettes, type Colours } from './brand.ts';

export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1350;

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Escapes, then sets *words in asterisks* in the accent colour. */
const rich = (s: string) => esc(s).replace(/\*([^*]+)\*/g, '<span class="hl">$1</span>');
const plain = (s: string) => s.replace(/\*/g, '');

// Plain glyphs, never an operator's logo (Commuttr is not affiliated with any of them).
const icon = {
  train: (s = 40) =>
    `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 11h14M9 21l1.5-4M15 21l-1.5-4"/><circle cx="9" cy="14" r=".6" fill="currentColor"/><circle cx="15" cy="14" r=".6" fill="currentColor"/></svg>`,
  bus: (s = 40) =>
    `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="15" rx="3"/><path d="M4 11h16M7 18v2.5M17 18v2.5"/><circle cx="8" cy="14.5" r=".6" fill="currentColor"/><circle cx="16" cy="14.5" r=".6" fill="currentColor"/></svg>`,
  arrow: (s = 28) =>
    `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`,
  check: (s = 26) =>
    `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`,
};

/** Concentric arcs echoing the C mark, drawn as outlines behind the type. */
function rings(c: Colours, style: string, size = 900): string {
  const arcs = [0, 1, 2]
    .map((i) => {
      const r = 200 - i * 46;
      return `<path d="M ${300 + r * Math.cos(-0.25 * Math.PI)} ${300 + r * Math.sin(-0.25 * Math.PI)} A ${r} ${r} 0 1 0 ${300 + r * Math.cos(0.25 * Math.PI)} ${300 + r * Math.sin(0.25 * Math.PI)}" stroke="${c.ghost}" stroke-width="26" fill="none" stroke-linecap="round"/>`;
    })
    .join('');
  return `<svg viewBox="0 0 600 600" width="${size}" height="${size}" style="position:absolute;${style}">${arcs}<circle cx="${300 + 200 * Math.cos(-0.25 * Math.PI) + 40}" cy="${300 + 200 * Math.sin(-0.25 * Math.PI) - 20}" r="30" fill="${c.ghost}"/></svg>`;
}

function headlineSize(h: string, base: number): number {
  const n = plain(h).length;
  if (n <= 26) return base + 16;
  if (n <= 44) return base;
  return base - 14;
}

function head(card: CardSpec, size: number, extra = ''): string {
  const badge = card.badge ? `<div class="badge">${esc(card.badge)}</div>` : '';
  return `<h1 style="font-size:${headlineSize(card.headline, size)}px;${extra}">${rich(card.headline)}</h1>${badge}`;
}

function shell(card: CardSpec, c: Colours, body: string, opts: { appUrl: string; note?: string; photo?: string; bgArt?: string }): string {
  const onPhoto = Boolean(opts.photo);
  const text = onPhoto ? '#FFFFFF' : c.text;
  const muted = onPhoto ? 'rgba(255,255,255,0.78)' : c.muted;
  const line = onPhoto ? 'rgba(255,255,255,0.28)' : c.line;
  const accent = onPhoto ? brand.orange : c.accent;
  const bg = onPhoto
    ? `linear-gradient(180deg, rgba(10,12,14,0.55) 0%, rgba(10,12,14,0) 22%, rgba(10,12,14,0) 42%, rgba(10,12,14,0.88) 78%, rgba(10,12,14,0.94) 100%), url('${opts.photo}') center/cover no-repeat`
    : c.bg;
  const logoBorder = c.dark || onPhoto ? 'box-shadow:inset 0 0 0 1.5px rgba(255,255,255,0.14);' : '';
  return `<!doctype html><html><head><meta charset="utf-8">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@300;400;500;600;700&display=block" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:${CARD_WIDTH}px;height:${CARD_HEIGHT}px}
body{background:${bg};color:${text};font-family:'Inter Tight',Inter,'Segoe UI',Roboto,Arial,sans-serif;-webkit-font-smoothing:antialiased;overflow:hidden;position:relative;font-feature-settings:'tnum' 1,'ss01' 1}
.frame{position:absolute;inset:0;padding:76px 80px 68px;display:flex;flex-direction:column}
.top{display:flex;align-items:center;justify-content:space-between;position:relative;z-index:2}
.mark{display:flex;align-items:center;gap:16px;font-weight:600;font-size:30px;letter-spacing:-0.02em}
.logo{width:56px;height:56px;border-radius:16px;background:${brand.ink};display:flex;align-items:center;justify-content:center;${logoBorder}}
.logo img{width:40px;height:40px}
.eyebrow{border:1.5px solid ${line};color:${text};font-weight:500;font-size:18px;letter-spacing:.14em;text-transform:uppercase;padding:12px 22px;border-radius:999px;${onPhoto ? 'background:rgba(10,12,14,0.28);backdrop-filter:blur(8px);' : ''}}
h1{font-weight:500;line-height:1.02;letter-spacing:-0.035em;position:relative;z-index:2}
.hl{color:${accent}}
.badge{display:inline-block;align-self:flex-start;margin-top:30px;background:${accent};color:${onPhoto ? '#fff' : c.onAccent};font-weight:600;font-size:24px;letter-spacing:-0.01em;padding:12px 24px;border-radius:999px;position:relative;z-index:2}
.body{font-size:30px;line-height:1.38;color:${muted};font-weight:400;letter-spacing:-0.01em;position:relative;z-index:2}
.muted{color:${muted}}
.grow{flex:1;position:relative;z-index:2}
.foot{display:flex;align-items:center;justify-content:space-between;gap:24px;margin-top:32px;padding-top:28px;border-top:1.5px solid ${line};position:relative;z-index:2}
.url{display:flex;align-items:center;gap:12px;font-weight:600;font-size:24px;letter-spacing:-0.01em}
.url svg{color:${accent}}
.note{font-size:18px;line-height:1.35;color:${muted};max-width:470px;text-align:right}
.panel{background:${c.surface};color:${c.surfaceText};border:1.5px solid ${c.surfaceLine};border-radius:32px}
.panel .muted{color:${c.surfaceMuted}}
.tag{display:inline-block;background:${c.accent === '#FFFFFF' ? brand.orange : accent};color:#FFFFFF;font-weight:600;font-size:17px;letter-spacing:.02em;padding:6px 14px;border-radius:999px;vertical-align:middle}
.ico{width:76px;height:76px;border-radius:22px;display:flex;align-items:center;justify-content:center;flex:none;border:1.5px solid ${c.surfaceLine};color:${c.surfaceText}}
</style></head><body>
${opts.bgArt ?? ''}
<div class="frame">
  <div class="top">
    <div class="mark"><div class="logo"><img src="${logoDataUri}"></div>Commuttr</div>
    <div class="eyebrow">${esc(card.eyebrow)}</div>
  </div>
  ${body}
  <div class="foot">
    <div class="url">${icon.arrow()}<span>${esc(opts.appUrl)}</span></div>
    ${opts.note ? `<div class="note">${esc(opts.note)}</div>` : ''}
  </div>
</div></body></html>`;
}

// ---------- showdown layouts: numbers come from the planner, never the model ----------

function tagsFor(s: ShowdownData): Map<RideOption, string[]> {
  const out = new Map<RideOption, string[]>();
  const priced = s.options.filter((o) => o.fareCents != null);
  const cheapest = priced.length > 1 ? Math.min(...priced.map((o) => o.fareCents!)) : null;
  const fastest = s.options.length > 1 ? Math.min(...s.options.map((o) => o.minutes)) : null;
  for (const o of s.options) {
    const t: string[] = [];
    if (fastest != null && o.minutes === fastest) t.push('Fastest');
    if (cheapest != null && o.fareCents === cheapest) t.push('Cheapest');
    out.set(o, t);
  }
  return out;
}

const route = (s: ShowdownData) =>
  `<div class="muted" style="display:flex;align-items:center;gap:14px;font-size:26px;font-weight:500;letter-spacing:-0.01em">${esc(s.from)}<span class="hl">${icon.arrow(26)}</span>${esc(s.to)}<span style="margin-left:auto;font-size:20px;letter-spacing:.08em;text-transform:uppercase">${esc(s.dayLabel)}</span></div>`;

function rows(card: CardSpec, s: ShowdownData): string {
  const tags = tagsFor(s);
  const items = s.options
    .map(
      (o, i) => `<div style="display:flex;align-items:center;gap:28px;padding:34px 38px;${i ? `border-top:1.5px solid var(--sl)` : ''}">
      <div class="ico">${icon[o.mode]()}</div>
      <div style="flex:1;min-width:0">
        <div style="font-size:34px;font-weight:600;letter-spacing:-0.02em">${esc(o.operator)} ${(tags.get(o) ?? []).map((t) => `<span class="tag">${t}</span>`).join(' ')}</div>
        <div class="muted" style="font-size:23px;margin-top:6px">${esc(o.line)} · ${esc(o.departs)} → ${esc(o.arrives)}</div>
      </div>
      <div style="text-align:right">
        <div style="font-size:64px;font-weight:500;letter-spacing:-0.04em;line-height:1">${o.minutes}<span style="font-size:24px;font-weight:500;letter-spacing:0"> min</span></div>
        <div class="muted" style="font-size:20px;margin-top:8px;font-weight:500">${esc(o.fareText)}</div>
      </div></div>`,
    )
    .join('');
  return `<div style="margin-top:60px">${head(card, 84)}</div>
  <div class="grow" style="display:flex;flex-direction:column;justify-content:flex-end;gap:24px;padding-top:40px">
    ${route(s)}
    <div class="panel" style="--sl:${palettes[card.palette].surfaceLine}">${items}</div>
  </div>`;
}

function versus(card: CardSpec, s: ShowdownData): string {
  const tags = tagsFor(s);
  const [a, b] = s.options;
  const col = (o: RideOption) => `<div class="panel" style="flex:1;padding:40px 36px;display:flex;flex-direction:column">
      <div style="display:flex;align-items:center;justify-content:space-between"><div class="ico">${icon[o.mode]()}</div><div>${(tags.get(o) ?? []).map((t) => `<span class="tag">${t}</span>`).join(' ')}</div></div>
      <div style="font-size:36px;font-weight:600;letter-spacing:-0.02em;margin-top:34px">${esc(o.operator)}</div>
      <div class="muted" style="font-size:22px;margin-top:4px">${esc(o.line)}</div>
      <div style="font-size:168px;font-weight:400;letter-spacing:-0.06em;line-height:.9;margin-top:40px">${o.minutes}</div>
      <div class="muted" style="font-size:24px;font-weight:500;margin-top:8px">minutes · ${esc(o.departs)} → ${esc(o.arrives)}</div>
      <div style="margin-top:auto;padding-top:30px;font-size:22px;font-weight:600">${esc(o.fareText)}</div>
    </div>`;
  return `<div style="margin-top:56px">${head(card, 80)}</div>
  <div class="grow" style="display:flex;flex-direction:column;justify-content:flex-end;gap:24px;padding-top:36px">
    ${route(s)}
    <div style="display:flex;gap:22px;position:relative">${col(a)}${col(b)}
      <div style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:76px;height:76px;border-radius:999px;background:${palettes[card.palette].accent};color:${palettes[card.palette].onAccent};display:flex;align-items:center;justify-content:center;font-weight:600;font-size:24px;letter-spacing:.04em">VS</div>
    </div>
  </div>`;
}

function bignumber(card: CardSpec, s: ShowdownData): string {
  const c = palettes[card.palette];
  const sorted = [...s.options].sort((x, y) => x.minutes - y.minutes);
  const best = sorted[0];
  const max = Math.max(...sorted.map((o) => o.minutes));
  const bars = sorted
    .map(
      (o, i) => `<div style="display:flex;align-items:center;gap:22px">
      <div style="width:250px;font-size:22px;font-weight:500;flex:none">${esc(o.operator)}<div class="muted" style="font-size:18px;font-weight:400">${esc(o.line)}</div></div>
      <div style="flex:1;height:44px;border-radius:12px;background:${c.ghost}"><div style="height:100%;width:${Math.round((o.minutes / max) * 100)}%;border-radius:12px;background:${i === 0 ? c.accent : c.muted};opacity:${i === 0 ? 1 : 0.45}"></div></div>
      <div style="width:150px;text-align:right;font-size:26px;font-weight:600;flex:none">${o.minutes} min</div>
    </div>`,
    )
    .join('');
  return `<div style="margin-top:56px">${head(card, 64)}</div>
  <div class="grow" style="display:flex;flex-direction:column;justify-content:flex-end">
    <div style="display:flex;align-items:flex-end;gap:18px;line-height:.8">
      <div style="font-size:400px;font-weight:300;letter-spacing:-0.07em;margin-left:-14px" class="hl">${best.minutes}</div>
      <div style="font-size:60px;font-weight:500;padding-bottom:30px;letter-spacing:-0.03em">min</div>
    </div>
    <div class="muted" style="font-size:26px;margin-top:22px;line-height:1.35">${esc(s.from)} → ${esc(s.to)} by ${esc(best.operator)} ${esc(best.line)}, ${esc(best.departs)} → ${esc(best.arrives)} · ${esc(best.fareText)}</div>
    <div style="display:flex;flex-direction:column;gap:20px;margin-top:44px">${bars}</div>
  </div>`;
}

function timeline(card: CardSpec, s: ShowdownData): string {
  const c = palettes[card.palette];
  const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const start = Math.floor(Math.min(...s.options.map((o) => mins(o.departs))) / 30) * 30;
  const end = Math.ceil(Math.max(...s.options.map((o) => mins(o.arrives))) / 30) * 30;
  const span = Math.max(end - start, 30);
  const pct = (m: number) => ((m - start) / span) * 100;
  const ticks: string[] = [];
  for (let m = start; m <= end; m += 30) {
    const label = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    ticks.push(`<div style="position:absolute;left:${pct(m)}%;top:0;bottom:0;border-left:1.5px dashed ${c.line}"></div><div class="muted" style="position:absolute;left:${pct(m)}%;bottom:-40px;transform:translateX(-50%);font-size:19px;font-weight:500">${label}</div>`);
  }
  const fastest = Math.min(...s.options.map((o) => o.minutes));
  const lanes = s.options
    .map((o) => {
      const a = pct(mins(o.departs));
      const w = pct(mins(o.arrives)) - a;
      const lead = o.minutes === fastest;
      return `<div style="position:relative;height:122px">
        <div style="position:absolute;left:0;top:0;font-size:24px;font-weight:600;display:flex;gap:12px;align-items:center">${icon[o.mode](26)}${esc(o.operator)} <span class="muted" style="font-weight:400">${esc(o.line)} · ${esc(o.fareText)}</span></div>
        <div style="position:absolute;left:${a}%;width:${w}%;top:48px;height:54px;border-radius:999px;background:${lead ? c.accent : c.surface};border:1.5px solid ${lead ? c.accent : c.surfaceLine};color:${lead ? c.onAccent : c.surfaceText};display:flex;align-items:center;justify-content:space-between;padding:0 20px;font-size:20px;font-weight:600;white-space:nowrap">
          <span>${esc(o.departs)}</span><span>${o.minutes} min</span><span>${esc(o.arrives)}</span></div>
      </div>`;
    })
    .join('');
  return `<div style="margin-top:56px">${head(card, 80)}</div>
  <div class="grow" style="display:flex;flex-direction:column;justify-content:flex-end;padding-bottom:44px">
    ${route(s)}
    <div style="position:relative;margin-top:40px">
      <div style="position:absolute;inset:0">${ticks.join('')}</div>
      <div style="position:relative;display:flex;flex-direction:column;gap:18px">${lanes}</div>
    </div>
  </div>`;
}

// ---------- text layouts ----------

function steps(card: CardSpec): string {
  const c = palettes[card.palette];
  const items = card.points
    .map(
      (p, i) => `<div style="display:flex;align-items:baseline;gap:34px;padding:30px 0;border-top:1.5px solid ${c.line}">
      <div class="hl" style="font-size:26px;font-weight:600;letter-spacing:.04em;width:44px;flex:none">0${i + 1}</div>
      <div style="font-size:36px;font-weight:500;letter-spacing:-0.025em;line-height:1.2">${esc(p)}</div></div>`,
    )
    .join('');
  return `<div style="margin-top:64px">${head(card, 88)}</div>
  <div class="grow" style="display:flex;flex-direction:column;justify-content:flex-end">
    ${card.body ? `<p class="body" style="max-width:860px;margin-bottom:40px">${esc(card.body)}</p>` : ''}
    <div style="border-bottom:1.5px solid ${c.line}">${items}</div>
  </div>`;
}

function statement(card: CardSpec): string {
  return `<div class="grow" style="display:flex;flex-direction:column;justify-content:center">
    ${head(card, 112, 'max-width:900px')}
    ${card.body ? `<p class="body" style="max-width:760px;margin-top:44px">${esc(card.body)}</p>` : ''}
  </div>`;
}

function photo(card: CardSpec): string {
  return `<div class="grow" style="display:flex;flex-direction:column;justify-content:flex-end">
    ${head(card, 90, 'max-width:900px')}
    ${card.body ? `<p class="body" style="max-width:820px;margin-top:30px">${esc(card.body)}</p>` : ''}
  </div>`;
}

function phone(card: CardSpec): string {
  const c = palettes[card.palette];
  const skeleton = (w: number) => `<div style="height:12px;width:${w}%;border-radius:6px;background:#E7E3DD"></div>`;
  const result = (name: string, mode: 'train' | 'bus', hl = false) => `<div style="border:1.5px solid ${hl ? brand.orange : '#EAE6E0'};border-radius:22px;padding:18px 18px;display:flex;gap:14px;align-items:center;background:#fff">
      <div style="width:46px;height:46px;border-radius:14px;background:#F0EDE8;display:flex;align-items:center;justify-content:center;color:#101418">${icon[mode](26)}</div>
      <div style="flex:1;display:flex;flex-direction:column;gap:8px"><div style="font-size:17px;font-weight:600;color:#101418">${name}</div>${skeleton(70)}</div>
    </div>`;
  const screen = `<div style="position:absolute;inset:0;background:#F5F3EF;padding:58px 22px 22px;display:flex;flex-direction:column;gap:14px;color:#101418">
      <div style="font-size:15px;font-weight:600;color:#61666C">Good morning</div>
      <div style="font-size:30px;font-weight:600;letter-spacing:-0.03em">Where to?</div>
      <div style="background:#fff;border-radius:22px;padding:6px 18px;border:1.5px solid #EAE6E0">
        <div style="padding:14px 0;border-bottom:1.5px solid #EAE6E0;font-size:17px;display:flex;gap:10px;align-items:center"><span style="width:10px;height:10px;border-radius:9px;border:2.5px solid #101418"></span>Bellville</div>
        <div style="padding:14px 0;font-size:17px;display:flex;gap:10px;align-items:center"><span style="width:10px;height:10px;border-radius:9px;background:${brand.orange}"></span>Cape Town</div>
      </div>
      ${result('Metrorail', 'train', true)}${result('MyCiTi', 'bus')}${result('Golden Arrow', 'bus')}
    </div>`;
  const pts = card.points
    .map(
      (p) => `<div style="display:flex;gap:16px;align-items:flex-start;font-size:27px;font-weight:500;line-height:1.25;letter-spacing:-0.015em"><span class="hl" style="flex:none;margin-top:2px">${icon.check()}</span><span>${esc(p)}</span></div>`,
    )
    .join('');
  return `<div style="margin-top:60px">${head(card, 80, 'max-width:920px')}</div>
  <div class="grow" style="display:flex;gap:40px;align-items:flex-end;margin-top:36px">
    <div style="flex:1;display:flex;flex-direction:column;gap:30px;padding-bottom:8px">
      ${card.body ? `<p class="body" style="font-size:26px">${esc(card.body)}</p>` : ''}
      ${pts}
    </div>
    <div style="width:392px;height:700px;flex:none;position:relative;margin-bottom:-110px;border-radius:58px;background:${brand.ink};padding:12px;box-shadow:0 40px 80px rgba(0,0,0,${c.dark ? 0.5 : 0.18})">
      <div style="position:relative;width:100%;height:100%;border-radius:47px;overflow:hidden">${screen}
        <div style="position:absolute;top:14px;left:50%;transform:translateX(-50%);width:110px;height:30px;border-radius:20px;background:${brand.ink}"></div>
      </div>
    </div>
  </div>`;
}

export function cardHtml(card: CardSpec, appUrl: string): string {
  const c = palettes[card.palette];
  const s = card.showdown;
  const note = s?.footnote;
  switch (card.layout) {
    case 'rows':
      return shell(card, c, rows(card, s!), { appUrl, note, bgArt: rings(c, 'right:-330px;top:-260px', 980) });
    case 'versus':
      return shell(card, c, versus(card, s!), { appUrl, note, bgArt: rings(c, 'right:-430px;top:60px', 1000) });
    case 'bignumber':
      return shell(card, c, bignumber(card, s!), { appUrl, note, bgArt: rings(c, 'right:-360px;top:180px', 1000) });
    case 'timeline':
      return shell(card, c, timeline(card, s!), { appUrl, note, bgArt: rings(c, 'right:-380px;top:-320px', 960) });
    case 'photo': {
      const uri = card.photoPath ? `data:image/png;base64,${readFileSync(card.photoPath).toString('base64')}` : undefined;
      if (!uri) return shell({ ...card, layout: 'statement' }, c, statement(card), { appUrl, bgArt: rings(c, 'right:-300px;bottom:-200px', 1100) });
      return shell(card, c, photo(card), { appUrl, photo: uri });
    }
    case 'phone':
      return shell(card, c, phone(card), { appUrl, bgArt: rings(c, 'right:-420px;top:120px', 1100) });
    case 'statement':
      return shell(card, c, statement(card), { appUrl, bgArt: rings(c, 'right:-300px;bottom:-220px', 1150) });
    case 'steps':
    default:
      return shell(card, c, steps(card), { appUrl, bgArt: rings(c, 'right:-380px;top:-300px', 960) });
  }
}
