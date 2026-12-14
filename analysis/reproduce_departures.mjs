#!/usr/bin/env node
// Reproduces data/starlink-departures-2026-confirmed.csv's first half: which
// objects left CelesTrak's "active" list between the first and last catalog
// snapshot, when each was last seen, and how high it was then.
// Used for "Where did 176 Starlink satellites go?"
// (https://skylens.yantraai.app/orbit-changes-2026.html). No dependencies; Node 18+.
//
//   node reproduce_departures.mjs <snapshot-folder> [out.csv]
//
// <snapshot-folder> holds the CelesTrak "active" three-line TLE files named
// tle-<ISO time>.txt. The files themselves are not redistributed here; their
// SHA-256 fingerprints are listed in the study (inputs table) and in
// https://skylens.yantraai.app/data/studies/orbit-changes-2026.json, so a copy
// from any archive can be checked byte for byte. Writes the same CSV as
// https://skylens.yantraai.app/data/studies/orbit-departures-2026.csv
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';

const [dir, out] = process.argv.slice(2);
if (!dir) { console.error('usage: node reproduce_departures.mjs <snapshot-folder> [out.csv]'); process.exit(1); }

const MU = 398600.4418;  // km^3/s^2, Earth's gravitational parameter
const RE = 6378.137;     // km, WGS-84 equatorial radius
// Mean motion (rev/day) -> semi-major axis by Kepler's third law -> heights.
const altitudes = (n, ecc) => { const a = Math.cbrt(MU / (n * 2 * Math.PI / 86400) ** 2); return { mean: a - RE, perigee: a * (1 - ecc) - RE }; };
const tleEpoch = (l1) => { const yy = Number(l1.slice(18, 20)); return new Date(Date.UTC(yy < 57 ? 2000 + yy : 1900 + yy, 0, 1) + (Number(l1.slice(20, 32)) - 1) * 86400000); };
const round = (x) => Math.round(x * 10) / 10;

// Snapshots in capture order; byte-identical copies are skipped.
const files = readdirSync(dir).filter((f) => /^tle-.*\.txt$/.test(f)).sort();
const seen = new Set();
const snaps = [];
for (const f of files) {
  const bytes = readFileSync(path.join(dir, f));
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  if (seen.has(sha256)) { console.error(`skip ${f} (identical to an earlier snapshot)`); continue; }
  seen.add(sha256);
  const lines = bytes.toString('utf8').split(/\r?\n/);
  const objects = new Map(); const epochs = [];
  for (let i = 0; i + 2 < lines.length; i++) {
    const l1 = lines[i + 1], l2 = lines[i + 2];
    if (!l1?.startsWith('1 ') || !l2?.startsWith('2 ')) continue;
    const id = l2.slice(2, 7).trim();                 // NORAD catalog number: identity, never the name
    const ecc = Number(`0.${l2.slice(26, 33).trim()}`);
    const n = Number(l2.slice(52, 63));
    if (!id || !Number.isFinite(n) || n <= 0) continue;
    const epoch = tleEpoch(l1); epochs.push(epoch.getTime());
    objects.set(id, { id, name: lines[i].trim(), ...altitudes(n, ecc) });
    i += 2;
  }
  epochs.sort((a, b) => a - b);
  const date = new Date(epochs[Math.floor(epochs.length / 2)]).toISOString().slice(0, 10); // median element epoch
  snaps.push({ file: f, sha256, date, objects });
  console.error(`${f}  sha256 ${sha256}  ${objects.size} objects  dated ${date}`);
}
if (snaps.length < 2) { console.error('need at least two distinct snapshots'); process.exit(1); }
const first = snaps[0], last = snaps.at(-1);

// Departures: on the first list, absent from the last; last-seen = latest snapshot listing it.
const rows = [...first.objects.values()].filter((o) => !last.objects.has(o.id)).map((o) => {
  let li = snaps.length - 1; while (li >= 0 && !snaps[li].objects.get(o.id)) li--;
  const ls = snaps[li].objects.get(o.id);
  return { id: o.id, name: ls.name, starlink: /^STARLINK/i.test(ls.name), firstMean: o.mean, lastSeen: snaps[li].date, lastMean: ls.mean, lastPerigee: ls.perigee };
}).sort((a, b) => a.lastPerigee - b.lastPerigee);

const cell = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
const csv = ['catalog_number,name,is_starlink,first_mean_altitude_km,last_seen_date,last_seen_mean_altitude_km,last_seen_perigee_km',
  ...rows.map((d) => [d.id, d.name, d.starlink, round(d.firstMean), d.lastSeen, round(d.lastMean), round(d.lastPerigee)].map(cell).join(','))].join('\n') + '\n';
if (out) writeFileSync(out, csv); else process.stdout.write(csv);
const sl = rows.filter((d) => d.starlink);
console.error(`${rows.length} objects left the list (${first.date} -> ${last.date}); ${sl.length} Starlinks, ${sl.filter((d) => d.lastPerigee < 350).length} last seen with perigee below 350 km`);
