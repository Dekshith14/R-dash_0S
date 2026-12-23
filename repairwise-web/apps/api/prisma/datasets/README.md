---
license: cc-by-4.0
language:
- en
pretty_name: "InnoReviews open device data (smartphone, laptop, tablet, chipset, CPU and GPU rankings)"
tags:
- smartphones
- laptops
- tablets
- cpu
- gpu
- benchmarks
- consumer-electronics
size_categories:
- 1K<n<10K
configs:
- config_name: phones
  data_files: ranking-phones.csv
  default: true
- config_name: laptops
  data_files: ranking-laptops.csv
- config_name: tablets
  data_files: ranking-tablets.csv
- config_name: soc
  data_files: ranking-soc.csv
- config_name: laptop_cpu
  data_files: ranking-cpu.csv
- config_name: desktop_cpu
  data_files: ranking-desktop-cpu.csv
- config_name: gpu
  data_files: ranking-gpu.csv
- config_name: phone_batteries
  data_files: phone-batteries.csv
- config_name: laptop_cpu_names
  data_files: laptop-cpu-names.csv
- config_name: antutu_12_vs_11
  data_files: antutu-12-vs-11.csv
---
# InnoReviews open device data: 2026-11-01 snapshot

> **Canonical source:** this is a mirror of the Zenodo record https://doi.org/10.5281/zenodo.23858977 (version 2026-11-01; all versions: https://doi.org/10.5281/zenodo.23858976). The files here are byte-identical to that version and are updated with each new Zenodo version.

These files are rankings and studies of smartphones, laptops, tablets, mobile chipsets, laptop and desktop processors, and graphics cards. They come from the [InnoReviews](https://innoreviews.com) device catalog.

This is a dated snapshot. The live files update as devices are added. Every file and its source page is listed at **https://innoreviews.com/data**.

- **Snapshot date:** 2026-11-01
- **License:** [Creative Commons Attribution 4.0 International (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/)
- **Publisher:** InnoReviews (BENEERA LLC), https://innoreviews.com
- **Editor:** Baki Billah
- **Methodology:** https://innoreviews.com/methodology

## How to cite

> InnoReviews, "InnoReviews open device data" (snapshot 2026-11-01), https://innoreviews.com/data

When you quote a single figure, give the date as well, because the live numbers change as the catalog grows.

## Files

### Rankings (7 files)

Each ranking file lists every device in a category that has an Inno Score. A device still waiting for benchmark results has no score, so it is not ranked.

| File | Rows | Category | Sub-score columns |
|---|---:|---|---|
| `ranking-phones.csv` | 1,369 | Smartphones | performance, display, camera, battery, features |
| `ranking-laptops.csv` | 570 | Laptops | performance, graphics, display, battery, portability |
| `ranking-tablets.csv` | 312 | Tablets | performance, display, battery, portability, features |
| `ranking-soc.csv` | 177 | Mobile chipsets (SoC) | cpu, gpu, benchmarks, ai, efficiency |
| `ranking-cpu.csv` | 196 | Laptop processors | singleCore, multiCore, efficiency, igpu, platform |
| `ranking-desktop-cpu.csv` | 228 | Desktop processors | singleCore, multiCore, gaming |
| `ranking-gpu.csv` | 120 | Graphics cards | rasterization, rayTracing, memory, efficiency, compute |

Columns:

| Column | Meaning |
|---|---|
| `rank` | Position in the category by Inno Score (1 = highest). |
| `name`, `brand` | Device name and maker. |
| `url` | The device's page on innoreviews.com, with full specifications and sources. |
| `inno_score` | Overall Inno Score, 0–100. A weighted combination of the sub-scores (see the methodology). |
| `score_*` | Sub-scores, 0–100, one decimal. Empty means the inputs for that sub-score are not yet available. |
| `release_date` | Launch or release date (YYYY-MM-DD). |
| `launch_price_usd` | Launch price in US dollars, where one was announced. Empty otherwise. |

### Studies (3 files)

| File | Rows | Study page | What it holds |
|---|---:|---|---|
| `phone-batteries.csv` | 1,104 | https://innoreviews.com/data/phone-batteries | Every phone in the catalog launched since 2024, with battery capacity, wired charging power, weight and thickness. |
| `laptop-cpu-names.csv` | 178 | https://innoreviews.com/data/laptop-cpu-names | Laptop processors grouped by their marketing badge (Core i7, Ryzen 7, Core Ultra 7…), with launch year, cores, threads and an InnoReviews speed tier. |
| `antutu-12-vs-11.csv` | 126 | https://innoreviews.com/data/antutu-12-vs-11 | Phones and tablets with both an AnTuTu V11 and an AnTuTu V12 result, and the percentage change between the two versions. |

`phone-batteries.csv` columns:
- `name`, `brand`, `url`: as above.
- `maker_group`: the parent group (for example Xiaomi includes Redmi and POCO, and Transsion covers Tecno, Infinix and itel). Empty for makers outside the study's 18 groups.
- `release_date`, `launch_year`.
- `battery_mah`: rated battery capacity.
- `wired_charging_w`: maximum wired charging power.
- `weight_g`, `thickness_mm`.

All values are manufacturer specifications. A cell is empty when the maker did not publish the value.

`laptop-cpu-names.csv` columns:
- `name`, `brand`, `url`: as above.
- `family`: for example AMD Ryzen or Intel Core Ultra.
- `badge`: for example Ryzen 5 or Core i7.
- `badge_number`: the number on the badge (3, 5, 7 or 9).
- `launch_year`, `cores`, `threads`.
- `innoreviews_cpu_tier`: A to D, from the chip's average multi-thread PassMark CPU Mark.

| Tier | PassMark CPU Mark | Typical chips |
|---|---|---|
| A | 22,000 and above | Current Core i7 H, Core Ultra 7 and Ryzen 7 class and above |
| B | 15,000–21,999 | Recent mainstream Core i7 and Ryzen 7, plus older H-series chips |
| C | 9,000–14,999 | Older or low-power Core i7, and many recent Core i5 chips |
| D | below 9,000 | Legacy and budget chips |

`antutu-12-vs-11.csv` columns:
- `name`, `brand`.
- `category`: phones or tablets.
- `chipset`, `launch_year`.
- `antutu12_vs_11_change_pct`: AnTuTu V12 score versus the same device's AnTuTu V11 score, as a percentage change. Both scores come from AnTuTu's own rankings.
- `url`.

## What is not included

Third-party benchmark results are not included in these files: AnTuTu, Geekbench, 3DMark, PassMark and similar. They belong to their publishers, so we only publish values we derive ourselves (scores, tiers, percentage changes) alongside plain identifying facts. The underlying results, with their sources, are shown on each device's page.

## Errors and requests

If you find a wrong value or need a different cut of the data, contact us through https://innoreviews.com/about.
