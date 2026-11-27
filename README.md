[![news-image-20261127](https://make.fun/badge/news-image-20261127.svg)](https://make.fun/bounty/news-image-20261127)
[![rank](https://make.fun/badge/news-image-20261127/kuro1996/news-image-20261127/rank.svg)](https://make.fun/bounty/news-image-20261127)
[![reward](https://make.fun/badge/news-image-20261127/kuro1996/news-image-20261127/reward.svg)](https://make.fun/bounty/news-image-20261127)

# News Image — 27 November 2026

**Competition:** [news-image-20261127](https://make.fun/bounty/news-image-20261127) — *Sum up 27 November's world news in one image* ($100, 50 places paid).

## The image

An editorial newspaper front page, **"THE WORLD TODAY — Friday 27 November 2026"**, drawn fully procedurally by `main.ts` (Node 22 stdlib only, no network, deterministic — two runs produce byte-identical PNGs).

The page carries 35 stories, all first reported 27 Nov 2026 (Reuters, BBC, NPR, NASA, FAO/WFP, ACC):

- **Lead:** Black Friday — shoppers hit the malls as stocks trade a half-day; Adobe expects $12.9bn in online sales, +9.2% year on year.
- **Lead 2:** EU leaders fail to bridge budget splits after a 12-hour summit; the €1.582tn budget and €45bn Ukraine loan are pushed to 17–18 December.
- **Lead 3:** NFL Thanksgiving — Bears, Eagles and Bills all win on final plays.
- **More:** US goods trade deficit widens to $149.5bn, hackers breach the US Air Force's Cloud One platform, UK benefits go offline after a DWP cyber incident (announced Friday 08:11 GMT), rare turtles seized at Schiphol airport (announced Friday 13:38 UTC), Uganda to pull troops from DR Congo, UN warns hunger will worsen in 16 hotspots, China industrial profits jump 20.1%, NZ's ruling coalition falls one seat short in the final count, and 26 more numbered stories — plus a world map with 10 pins, a UTC timeline, a 9-region bar, and a DATE CHECK box in the footer.

## Date discipline

Friday 27 November is the day after Thanksgiving, so most "big news" circulating in social summaries is actually 26 November — and is deliberately left out. The DATE CHECK panel names what was excluded and why: Kuwait drone strike, Jazan refinery attack, Kyiv strikes, Gaza deaths, the Trump–Putin call, US chip curbs, SpaceX's 1m satellites (all first reported 26 Nov), and US GDP 4.3% / PCE 3.8% (25 Nov). Two stories are Friday *announcements* of earlier events and are framed that way: the DWP cyber incident (Thursday night) and the Schiphol turtles (seized 21 Nov). The Asia Cup semi-final (#26) was still in progress at build time, so the headline states only the verified innings score — Bangladesh A 232/8, Shahadat Hossain 103 not out — with no result guessed. The South Korea export figure (#30) is a Reuters poll ("SEEN"), not a data release.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This writes `out/entry.png` (1024x1024, under 1 MiB).
