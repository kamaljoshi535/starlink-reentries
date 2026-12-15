# Starlink re-entries: open data

How many SpaceX Starlink satellites have re-entered Earth's atmosphere, month by month
since 2019, with launches, generations and lifetimes. Derived from Jonathan McDowell's
[GCAT](https://planet4589.org/space/gcat) catalog (CC BY 4.0).

See the charts, FAQ and method on the **[Starlink re-entry counter](https://skylens.yantraai.app/how-many-starlink-satellites-have-reentered.html)**,
and the four-month catalog analysis **[Where did 176 Starlink satellites go?](https://skylens.yantraai.app/orbit-changes-2026.html)**
on [SkyLens](https://skylens.yantraai.app/). This repository is updated automatically from the
same files as the live counter; each data date is a dated [tag](https://github.com/skylensspace/starlink-reentries/tags) (for example `data-2026-12-11`).

## Headline numbers (data as of 2026-12-11)

| | |
|---|---|
| Starlinks launched (since May 2019) | 13,100 |
| Re-entered | 1,942 (15%) |
| Still in orbit | 11,158 |
| Re-entered in the last 90 days | 161 (about 1.8 a day) |
| Record year | 2025 (673) |
| Median age at re-entry* | 3.8 years |
| Lost within 60 days of launch | 118 (largest: 38 in the Feb 2022 geomagnetic storm, 20 after the Jul 2024 upper-stage problem) |

\* Satellites that re-entered at least 60 days after launch.

## Files

| File | Contents |
|---|---|
| [data/starlink-reentries-monthly.csv](data/starlink-reentries-monthly.csv) | Re-entries per month (UTC), Jan 2020 → today; `partial_month` marks the month in progress |
| [data/starlink-by-year.csv](data/starlink-by-year.csv) | Launched and re-entered per year |
| [data/starlink-by-generation.csv](data/starlink-by-generation.csv) | Launched / in orbit / re-entered per satellite generation |
| [data/starlink-departures-2026-confirmed.csv](data/starlink-departures-2026-confirmed.csv) | The 176 Starlinks that left CelesTrak's active list between Aug 3 and Nov 22, 2026, with last-seen altitude and GCAT re-entry date |
| [data/starlink-reentries.json](data/starlink-reentries.json) | Everything above in one file, plus recent counts, lifetime quartiles and age histogram |

## Method

- **Source:** GCAT's standard catalog (`satcat`), its catalog of newer six-digit catalog
  numbers (`satcat100k`) and its auxiliary catalog (`auxcat`, objects that never entered
  the official list, such as the February 2022 losses).
- **Included:** every payload named Starlink. **Excluded:** Starship test dummies
  ("Starlink Simulator") and duplicate entries created by bad tracking data.
- **Re-entered** means GCAT gives a re-entry date. It covers both deliberate deorbits
  and natural decay, which the catalog does not separate. 622 of the 1,942 dates are
  marked approximate in GCAT (usually within about a day).
- **Recent weeks can still rise**: re-entries are added after they are confirmed.
- **Cross-check:** all 176 Starlinks that dropped off CelesTrak's active list between
  August and November 2026 are recorded in GCAT as re-entered, a median of 13 days after
  they were last seen on the list (at most 37). This interval runs from our last snapshot
  that still listed each satellite; snapshots were irregular, so it is not the length of the final
  descent. Without the 25 approximate re-entry dates the median is still 13 days.

  | Last seen on the list | Starlinks | Median days to recorded re-entry |
  |---|---:|---:|
  | 2026-08-03 | 53 | 21 |
  | 2026-09-08 | 33 | 10 |
  | 2026-09-29 | 29 | 7 |
  | 2026-10-16 | 61 | 22 |

## Reproduce

Two dependency-free Node scripts (Node 18+) in [analysis/](analysis/) rebuild the study's
record-level files byte for byte:

```sh
node analysis/reproduce_departures.mjs <snapshot-folder> departures.csv   # 286 departures, 176 Starlinks
node analysis/confirm_reentries.mjs departures.csv <gcat-folder> confirmed.csv
```

The first needs the five CelesTrak "active" catalog snapshots (Aug 3 – Nov 22, 2026). They are
not redistributed here; their SHA-256 fingerprints are listed in the study and in
[orbit-changes-2026.json](https://skylens.yantraai.app/data/studies/orbit-changes-2026.json), so
copies from any archive can be checked. The second needs GCAT's `satcat.tsv`, `satcat100k.tsv`
and `auxcat.tsv` from [planet4589.org/space/gcat](https://planet4589.org/space/gcat/tsv/cat/);
GCAT keeps growing, so later downloads can add re-entries.

## License and citation

CC BY 4.0. Please credit:
> SkyLens (https://skylens.yantraai.app), data from GCAT (J. McDowell, planet4589.org/space/gcat)

GCAT is © Jonathan McDowell, CC BY 4.0. Please also cite GCAT if you use the underlying
catalog: McDowell, Jonathan C., 2020. *General Catalog of Artificial Space Objects*,
https://planet4589.org/space/gcat
