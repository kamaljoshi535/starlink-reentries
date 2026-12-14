#!/usr/bin/env node
// Second half: checks each departed Starlink against GCAT (J. McDowell's
// General Catalog of Artificial Space Objects, CC BY 4.0) and reproduces
// data/starlink-departures-2026-confirmed.csv plus the summary statistics in
// the study (median days to re-entry, robustness check, per-snapshot medians).
// No dependencies; Node 18+.
//
//   node confirm_reentries.mjs <departures.csv> <gcat-folder> [out.csv]
//
// <departures.csv>: output of reproduce_departures.mjs (or the site's
// orbit-departures-2026.csv). <gcat-folder>: satcat.tsv, satcat100k.tsv and
// auxcat.tsv from https://planet4589.org/space/gcat/tsv/cat/ .
// GCAT is updated over time, so later downloads can add re-entries.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const [depFile, gcatDir, out] = process.argv.slice(2);
if (!depFile || !gcatDir) { console.error('usage: node confirm_reentries.mjs <departures.csv> <gcat-folder> [out.csv]'); process.exit(1); }

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
// GCAT dates look like "2026 Oct 16 1234?" -> 2026-10-16 ("?" marks approximate).
const vagueDate = (s) => { const m = /^\s*(\d{4})\s+([A-Za-z]{3})\s+(\d{1,2})/.exec(s || ''); if (!m) return null; const mo = MONTHS.indexOf(m[2].toLowerCase()); return mo < 0 ? null : `${m[1]}-${String(mo + 1).padStart(2, '0')}-${String(m[3]).padStart(2, '0')}`; };
const days = (a, b) => (Date.parse(b) - Date.parse(a)) / 86400000;
const median = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };

// Starlink payloads in GCAT (excluding Starship test dummies and bad-tracking entries).
const byCat = new Map();
for (const name of ['satcat', 'satcat100k', 'auxcat']) {
  const file = path.join(gcatDir, `${name}.tsv`);
  if (!existsSync(file)) { console.error(`missing ${file}`); process.exit(1); }
  const lines = readFileSync(file, 'utf8').split('\n');
  const cols = lines[0].replace(/^#/, '').split('\t').map((c) => c.trim());
  const ix = Object.fromEntries(cols.map((c, i) => [c, i]));
  for (const line of lines.slice(1)) {
    if (!line || line.startsWith('#')) continue;
    const f = line.split('\t').map((v) => v.trim());
    const type = f[ix.Type] || '', nm = f[ix.Name] || '';
    if (type[0] !== 'P' || !nm.startsWith('Starlink') || nm.includes('Simulator') || type.slice(1, 3).includes('X')) continue;
    const status = f[ix.Status];
    const reentry = status === 'O' ? null : vagueDate(f[ix.DDate]);
    byCat.set(String(Number(f[ix.Satcat])), { status, reentry, approx: status !== 'O' && (f[ix.DDate] || '').includes('?') });
  }
}

const [head, ...lines] = readFileSync(depFile, 'utf8').trim().split('\n');
const h = head.split(',');
const dep = lines.map((r) => Object.fromEntries(r.split(',').map((v, i) => [h[i], v]))).filter((r) => r.is_starlink === 'true');
const out_ = [], lags = [], exact = [], byLast = new Map();
for (const d of dep) {
  const s = byCat.get(String(Number(d.catalog_number)));
  out_.push([d.catalog_number, d.name, d.last_seen_date, d.last_seen_mean_altitude_km, d.last_seen_perigee_km, s?.status || '', s?.reentry || '', s?.reentry ? String(Boolean(s.approx)) : '']);
  if (!s?.reentry) continue;
  const lag = days(d.last_seen_date, s.reentry);
  lags.push(lag); if (!s.approx) exact.push(lag);
  if (!byLast.has(d.last_seen_date)) byLast.set(d.last_seen_date, []);
  byLast.get(d.last_seen_date).push(lag);
}
const csv = 'catalog_number,name,last_seen_date,last_seen_mean_altitude_km,last_seen_perigee_km,gcat_status,gcat_reentry_date,reentry_date_approximate\n'
  + out_.sort((a, b) => (b[6] || '').localeCompare(a[6] || '') || Number(a[0]) - Number(b[0])).map((r) => r.join(',')).join('\n') + '\n';
if (out) writeFileSync(out, csv); else process.stdout.write(csv);
console.error(`${lags.length} of ${dep.length} departed Starlinks have a GCAT re-entry date`);
console.error(`median ${Math.round(median(lags))} days after last seen (max ${Math.round(Math.max(...lags))}); without the ${lags.length - exact.length} approximate dates: ${Math.round(median(exact))} days`);
for (const [date, l] of [...byLast].sort(([a], [b]) => a.localeCompare(b))) console.error(`  last seen ${date}: ${l.length} Starlinks, median ${Math.round(median(l))} days`);
