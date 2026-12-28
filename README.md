# ARTI Small Calculators (Small Code Hub)

A single home page for engineering calculator tools. Each tool is listed as a card/button; clicking opens the calculator page.

**Stack:** Next.js · Vercel · GitHub

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

## Ship tank capacity

`/tank-capacities` serves the Ship Tank Capacity calculator, replacing the previous Tank Capacities calculator. It calculates fuel requirements and other vessel tanks, saves the project in the browser, and provides a printable report.

- `/tank-capacities` — fuel tank
- `/tank-capacities/other-tanks` — other tanks
- `/tank-capacities/diger-tanklar` — redirects to other tanks

The calculator runs entirely in the browser. Its HTML, compiled JavaScript, styles, and images are in `public/marine-fuel-planner/`. Next.js rewrites serve these files on Vercel without additional functions or environment variables.

## Ice power calculator

`/ice-power` calculates the minimum engine power for ice-class ships according to Bureau Veritas NR467, Pt F, Ch 8, Sec 1, [3.1]. The English interface calculates both UIWL and LIWL, shows intermediate values, and provides a printable report. ICE CLASS ID has no minimum power requirement.

- `src/app/ice-power/page.tsx` — subpage and fonts
- `src/components/ice-power/` — calculator, report, and scoped styles
- `src/lib/ice-power/calculation.ts` — calculations, formatting, and validation

## EEDI calculator

`/eedi` calculates attained and required EEDI for Phase 3 in English. Each calculation step, limit calculation, and correction factor includes its formula, expandable numerical substitution, and an explanation. A PDF report includes the same inputs and explanations.

- `src/app/eedi/page.tsx` — subpage and fonts
- `src/components/eedi/` — calculator interface
- `src/lib/eedi/phase3.ts` — calculations and validation
- `src/lib/eedi/explanations.ts` — calculation details and explanations

## Engine room ventilation calculator

`/engine-room-ventilation` calculates engine-room combustion air, heat emissions and required ventilation airflow according to ISO 8861:1998. The English interface supports manufacturer data and ISO guidance values, shows numerical substitutions and clause references, and provides a printable report. Graph approximations and calculator assumptions are identified in the results. Interactive graphs show the curves from clauses 7.1–7.3 and Table 1, with markers for the current equipment, and are included in the printed report.

- `src/app/engine-room-ventilation/page.tsx` — subpage and fonts
- `src/components/engine-room-ventilation/` — calculator and scoped styles
- `src/lib/engine-room-ventilation/calculation.ts` — calculations and validation

## Add a new calculator

1. **`src/lib/tools.ts`** — add a new entry:

```ts
{
  id: "pipe-diameter",
  title: "Pipe Diameter Calculator",
  description: "Pipe sizing from flow rate and velocity.",
  href: "/pipe-diameter",
  category: "Mechanical",
},
```

2. **`src/app/pipe-diameter/page.tsx`** — create the calculator page (copy the `example-calc` folder as a starting point).

3. Refresh the dev server; the new card appears on the home page.

### External project (separate GitHub repo)

If a tool lives in its own Vercel project:

```ts
{
  id: "external-tool",
  title: "External Calculator",
  description: "...",
  href: "https://your-project.vercel.app",
  external: true,
},
```

## Deploy with GitHub + Vercel

**Repository:** [github.com/serdaryaras/small_calculators](https://github.com/serdaryaras/small_calculators)

```bash
git remote add origin https://github.com/serdaryaras/small_calculators.git
git push -u origin main
```

### Vercel

1. [vercel.com](https://vercel.com) → **Add New Project** → import **serdaryaras/small_calculators**.
2. Framework: **Next.js** (auto-detected). Root directory: `.` — click **Deploy**.
3. Production URL: `https://small-calculators.vercel.app` (or similar).

Every push to `main` triggers an automatic redeploy.

## Folder structure

```
src/
  app/
    page.tsx          ← Home page (cards/buttons)
    example-calc/     ← Example calculator page
  components/
    ToolCard.tsx      ← Home page card
    ToolLayout.tsx    ← Calculator page shell
  lib/
    tools.ts          ← Registry of all tools
```


## Structural Tank Heat Loss — v0.6.1

`/structural-heat-loss` serves the current Turkish standalone calculator. The previous React interface and legacy structural/TNO engine have been removed. Other calculators are unchanged.

- Source, assets and engineering notes: `calculators/structural-tank-heat/`
- Checks: `npm run test:structural` (47 checks)
- Build integration: `scripts/build-structural-heat-loss.mjs` generates `public/structural-tank-heat.html` before Next.js builds. The existing URL is served by a static rewrite in `next.config.ts`.
- Carbon steel conductivity follows temperature; empty double-bottom air uses λair/h. Port inputs mirror to starboard. Missing material data are explained; conditional preliminary results retain their assumptions.
- Project JSON, cargo JSON, CSV and report exports are available. Steam-coil sizing is not included in this replacement.

No API keys or runtime environment variables are needed by this calculator. The generated HTML embeds its material tables, scripts, fonts and logo.
