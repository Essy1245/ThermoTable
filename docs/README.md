# Developer and agent documentation

Tabs is a client-side thermodynamic property-table application built with React 19, TypeScript, Vite, Tailwind CSS, and a Canvas-based snippet renderer. Public usage instructions live in the [visual guide](../public/guide/index.html); keep implementation details in developer documentation.

## Local setup

Use Node.js 22.12 or newer and npm. The test command relies on Node's TypeScript stripping support.

```sh
git clone https://github.com/Essy1245/ThermoTable.git
cd ThermoTable
npm install
npm run dev
```

Open the local URL printed by Vite (normally `http://localhost:5173`). The guide is served at `/guide/` and is copied into the production build from `public/guide/`.

## Checks

```sh
npm run lint
npm test
npm run test:keyboard
npm run build
npm run preview
```

Run the appropriate checks before submitting changes. For documentation-only edits, inspect links and render affected pages. Screenshots should show actual application behavior; recapture them after changing the controls or flows they explain.

## Documentation map

| Document | Purpose |
| --- | --- |
| [Architecture](ARCHITECTURE.md) | State model, renderers, snippet engine, and implementation constraints. |
| [Data structures](DATA_STRUCTURES.md) | Data contracts and preservation of source decimals. |
| [Data audit](DATA_AUDIT.md) | Source-table coverage and transcription review. |
| [Deployment](DEPLOYMENT.md) | Hosting and custom-domain setup. |
| [Roadmap](../ROADMAP.md) | Planned product work. |
| [Code quality report](<Code Quality Report (GPT5.6-Sol High).md>) | Historical engineering recommendations; verify their current status before acting. |
| [TI-Nspire port](../nspire/README.md) | Calculator controls, build, transfer, and scope. |
| [TI-Nspire validation](../nspire/VALIDATION.md) | Host and handheld validation, including remaining checks. |

Technical guides and historical reports are collected here to keep the repository landing page focused on users. Calculator-specific documentation remains alongside the TI-Nspire port.

## Visual guide assets

- `public/guide/index.html`: static, responsive user guide; no framework or external assets required.
- `public/guide/guide.css`: design tokens and responsive guide styling.
- `public/guide/guide.js`: device preview tabs, screenshot enlargement, and active chapter navigation. All chapters and screenshot links remain available without JavaScript.
- [Design system](DESIGN.md): visual rules and guide-specific interaction decisions.
- `public/guide/images/`: screenshots from the running web app and an actual PNG downloaded from its snippet editor. Numbered dots on the overview are explanatory annotations.
- `src/App.tsx`: the header's **Guide** link opens the guide in a new tab so the current table session remains available.

AI transparency: the application has been implemented and refined collaboratively with AI coding agents.

## Keeping the visual guide current

`npm run guide:capture` starts an isolated Vite server, drives real app flows with Playwright, and refreshes the guide images in `public/guide/images/`. The example snippet is downloaded from the actual renderer. Images are staged in a temporary directory and copied only after the full flow succeeds.

First install the browser with `npx playwright install chromium`. For a system browser, set `GUIDE_BROWSER_PATH` to its executable. To capture an already running instance instead, set `GUIDE_BASE_URL` (including its trailing slash).

The GitHub Pages workflow installs Chromium, captures the guide, and then builds the app. Each deployment therefore publishes screenshots of that revision. README images use the deployed URLs so they follow the live guide; the workflow does not create automatic image commits. Local captures update the checked-in reference images when preparing a change.

This automates screenshots, annotations, snippet exports, and basic rendering checks—not the prose. When labels or workflows change, update the script selectors and the written steps together. A failed capture blocks deployment instead of silently publishing a broken walkthrough. Completely new features need a new guide section and capture flow. Keep explanatory copy under review even if capture passes.

Capture uses the standard [Playwright CI browser setup](https://playwright.dev/docs/ci).

## Keyboard browser regressions

`npm run test:keyboard` runs Playwright-backed Node tests against an isolated Vite server on port 5194. Install Chromium first (`npx playwright install chromium`) or set `GUIDE_BROWSER_PATH` to a system browser. No calculator is required.

The suite covers mobile Ctrl/Cmd+K and Enter, table-switcher Tab and Escape, native Tab/Shift+Tab inside menus, pressure and substance lookup, resizing across the mobile breakpoint, snippet Copy/Escape, and modal focus isolation. Clipboard writes are stubbed, so tests do not overwrite the system clipboard. The Pages workflow runs these checks before refreshing the guide and deploying.
