# Pulse

A workout tracker with no backend of its own, on [Hypersona](https://hypersona.org). Scan the QR code on a machine, log your sets, and follow the curve your load climbs. Your exercises, workouts and plans live in your own Hypersona, typed by a `workouts` shape package, so any app or agent you allow can read them too. It installs as an app on your phone and works at the gym without signal.

![Pulse's Today page: this week's workouts, today's planned leg day and the weights for each machine](docs/screenshot.png)

- **Scan the machine.** Technogym codes (`http://s.technogym.com/{line}/{exercise}`) name the exercise, so a first scan adds it. Precor, Life Fitness, Cybex, Hammer Strength and Matrix codes do not, so Pulse asks once which machine it is and knows the code from then on.
- **Log a set in two taps.** Weight and reps start at today's target, then at your last set. Done starts the rest timer, and the phone buzzes when it is over.
- **Pick the curve.** Double progression, linear, wave or percent: Pulse works out today's weight from the plan and what you lifted last time, and draws where the curve leads.
- **A first weight from your body.** On a machine with no sets yet, Pulse suggests a light start from your body weight, sex, age and training experience. After one session, your own sets take over.
- **Plans with a schedule.** Days on weekdays, exercises with sets, rep ranges, a start weight, a step and rest. Today shows what is next.

It runs at https://pulse.hypersona.org against the production Hypersona.

**Its own client ID.** The app's client ID is `https://pulse.hypersona.org/client.json`, a client ID document the build writes next to the app ([`scripts/client-document.mjs`](scripts/client-document.mjs)): the name, the logo, the terms and privacy notice, and the one redirect address `https://pulse.hypersona.org/`. `.github/workflows/pages.yml` builds it for `PUBLIC_URL` on every push to `main`. Hypersona reads it when someone connects, so the app needs no client ID that Hypersona hosts. A local run is the exception: Hypersona only reads documents from a public `https` address, so `VITE_CLIENT_ID` names a registration for `http://localhost:5173/` instead.

## Run it

You need Node 22.12 or later and an account on [app.hypersona.org](https://app.hypersona.org).

1. `git clone https://github.com/hypersona-org/workouts-demo && cd workouts-demo && npm install`
2. Register the app in the Developer area at `https://app.hypersona.org/admin/developer`: **Register an app**, **Hypersona hosts the client ID document**, redirect URI `http://localhost:5173/`.
3. Make a file named `.env` in the project folder that holds one line, `VITE_CLIENT_ID=<the client ID it shows>`. Write it without quotes, and make it in a text editor rather than with `echo` on Windows: the Command Prompt keeps the quotes in the file, Vite then finds no `VITE_CLIENT_ID`, the app sends its own `client.json`, and connecting fails with `invalid_client`.
4. `npm run dev`, open `http://localhost:5173/` and press **Connect with Hypersona**. With nothing stored yet, **Add a sample plan** adds a push, pull, legs plan and eight weeks of made-up workouts.

`npm run lint` runs ESLint (typescript-eslint and eslint-plugin-vue) and `npm run typecheck` runs `vue-tsc`; the Pages workflow runs both on every pull request.

`.github/workflows/sonar.yml` runs SonarQube Cloud on every pull request and every push to `main` (project `hypersona-org_workouts-demo`, settings in `sonar-project.properties`), with the coverage of `npm run coverage` (the Vitest tests). It needs no token in the repository: it signs in with the workflow's own GitHub identity (secretless analysis). Coverage counts the logic modules only: the screens (`.vue`), `src/main.ts` and the SDK wiring in `src/store.ts` are left out.

`npm test` runs the tests of the curves and the code reader. `npm run e2e` runs the phone checks in a browser (Playwright, Chromium on a Pixel 7 screen): logging a set by typing and stepping, and no double-tap zoom. They run the app with its data kept in memory (`e2e/fake-store.ts`, swapped in by `vite.config.ts` when `PULSE_E2E` is set), so they need no Hypersona; run `npx playwright install chromium` once first.

The camera needs HTTPS or `localhost`. To try it on a phone, run `npm run dev -- --host` behind an HTTPS tunnel, or use the Pages build.

## The shape

`shape/workouts.ttl` is the `workouts` 1.0.0 package: an `Exercise` (name, brand, line, the codes it was scanned with, muscles, weight step), a `Workout` with its `WorkoutSet`s (exercise, position, reps, weight, RPE), a `Plan` with `PlanDay`s on weekdays and `PlannedExercise`s that carry the sets, rep range, start weight, step, rest and `Curve`, and an `Athlete` for a first weight: `fhir:birthDate` and `fhir:gender` in a flat form, not the full FHIR RDF format, plus training experience. Its IRIs are relative; `hypersona.json` names the package and the CLI resolves them against the version's address, `{base}/shapes/{developer}/workouts/1.0.0`.

Body weight and height are the `Measurement` of [`wellbeing`](https://shapehub.org/hypersona/wellbeing), a package that comes with Hypersona: what was measured, the number in kilograms or centimetres, and when. `hypersona.json` declares it under `dependencies`, and `hypersona.lock.json` pins its version. It is a sensitive kind, so Pulse works without it: About you asks for it once and says why, and until it is allowed a new weight or height cannot be saved. When you turn it off for Pulse later, Pulse removes its copy from the device the next time it checks, along with a weight that was still waiting to be sent.

Until version 1.3 Pulse saved a `BodyMeasurement` of its own package, whose FHIR terms no health software could read. It still reads those, next to the new ones, and saves, changes and deletes none (`src/measurements.ts`). The kind stays in `workouts` 1.0.0, because a published version never changes.

```shell
npx hypersona shapes build --developer laurens --base https://app.hypersona.org   # prints the Turtle it would publish
npx hypersona shapes check                                                         # needs HYPERSONA_BASE_URL and HYPERSONA_PUBLISH_TOKEN
```

`.github/workflows/shapes.yml` checks the package on staging and production for every pull request. Every change on `main` saves it as a draft on both (`hypersona shapes publish --draft`), which only the developer's own account can use, so you try the app against the draft before anyone else can use it. Merging the release pull request releases the tested draft on both (`hypersona shapes release`), then checks that the bindings in `src/kinds/` match what production serves; see [Releases](#releases). The publish credentials are in the repository secrets. A published version never changes: to change the shape, raise the version.

`src/kinds/` holds the typed bindings for the kinds under `generate` in `hypersona.json`. After a publish they come from what production serves:

```shell
npx hypersona shapes pull --base https://app.hypersona.org
```

On `main`, the workflow runs `shapes pull --check` and fails when a binding differs from what production serves.

## How it works

- `OAuthSession` and the `<hypersona-connect>` button handle sign-in and consent (OAuth with PKCE). The app asks once, with one purpose, to keep exercises, workouts, plans and your details, and to read and add measurements.
- `openSync` keeps a copy on the device, shows each change at once and stores it in the background, also offline. An exercise added offline is pointed at by its key until it is stored, then sets and plans are rewritten to its address.
- A workout spans machines: on each one, Switch machine lists what is next in the plan day and what was done, and End workout ends the whole workout and shows its time, sets and load lifted. Today shows a workout finished today first, and the plan moves on to the next day. The machine you are on, and the values you typed, are kept on the device, so back, a locked phone or a reload return to it.
- Every screen shows a workout in one of four states, with the same mark: planned (a ring), in progress (a volt dot), done (a check) or missed (a dash). Only the workout in progress gets the filled volt card, and while it runs a bar above the tabs leads back to the machine. `src/states.ts` decides a day's state; `StateMark` and `StateChip` draw it.
- Today's week strip moves a week with the arrows or a swipe, and a tapped day shows its plan and workouts under the strip (`DayView`). A day can hold several workouts; one is in progress at a time. Continue goes back to it, and Resume reopens a finished one (finishing the running one first). Select merges workouts of a day into the earliest one, or deletes them. Any set done opens to change its weight and reps, or to delete it (`SetSheet`).
- From 1180 px wide (`src/wide.ts`), Today puts the machines beside the workout and shows under them how each one went last time (`LastTime`): the best set, the change over up to eight sessions and a line of the weights. The workout in progress is not counted. Plans shows every day of a plan side by side, where a phone folds them, and Machines and About you use two or three columns.
- A machine that does two exercises has one code: two exercises can carry the same code, and a scan then asks which one. A scan result can add another exercise to its code.
- The scanner uses the browser's `BarcodeDetector` and falls back to [jsQR](https://github.com/cozmo/jsQR) where it is missing (iOS Safari).
- A small service worker caches the app, so it opens with no signal.

## Make your own

This app is meant to be copied. Your copy keeps the people's data in their own Hypersona, so you still run no backend.

1. **Copy it.** Fork the repository, or clone it and start a new history (`rm -rf .git && git init`). Follow [Run it](#run-it) to run your copy on your machine; it needs its own app registration for `http://localhost:5173/`.
2. **Pick your kind of data.** It uses the `workouts` package under `shape/`, published under the developer name `laurens`: publish yours under your own name before you change it. `npx hypersona search <words>` lists the shapes on [ShapeHub](https://shapehub.org), and `npx hypersona add <package>` adds one to `hypersona.json` and writes its TypeScript binding. When no shape fits, publish your own package under your developer name: see [Publish a shape](https://developer.hypersona.org/shapes/publish/).
3. **Name it.** Change the name in `clientDocument(...)` in `vite.config.ts`: it is the name people see when they connect.
4. **Put it online.** Set `PUBLIC_URL` in `.github/workflows/pages.yml` to your app's address. The build serves `client.json` there, and that address is your app's client ID. Register it under **I host my own document** in the Developer area, then ask for a review: until the review, only you can connect to it. See [Register your app](https://developer.hypersona.org/apps/register/).
5. **Write your own terms.** The texts under `legal/` are this app's, with Thundr as the one who runs it. Replace them with your own before other people use your app.

Prefer to let a coding agent do it? Give Claude Code, Cursor or Codex the [Hypersona agent skill](https://developer.hypersona.org/agents/skill/) and this repository.

## Releases

[release-please](https://github.com/googleapis/release-please) keeps one release pull request open on `main`. It collects the Conventional Commits since the last release: `fix:` raises the patch version, `feat:` the minor version, and `chore:`, `ci:` and `docs:` (Dependabot's `chore(deps):` too) release nothing. The pull request updates `CHANGELOG.md` and the version in `package.json`.

1. Merge your changes to `main`. A change to the package saves it as a draft on staging and production. The live app does not change.
2. Try the changes against the draft with the developer's account, locally with `npm run dev`.
3. Merge the release pull request. That tags `vX.Y.Z` and makes the GitHub release, and `.github/workflows/release.yml` then runs Shapes on the tag, which releases the package on both, and then Pages, which publishes the app from the tag.

The app's version (the tag) and the package's version (`publish.version` in `hypersona.json`) are separate. A release releases the package version the manifest names, and leaves a version that is already published alone, so raise `publish.version` yourself when the kinds change. If a release fails, re-run the failed jobs of its Release run. Do not push `v*` tags by hand, or release-please and the tags drift apart.

## Licence

This material contains content from LOINC (https://loinc.org). LOINC is copyright Regenstrief Institute, Inc. and the Logical Observation Identifiers Names and Codes (LOINC) Committee and is available at no cost under the licence at https://loinc.org/license. HL7 and FHIR are registered trademarks of Health Level Seven International.

Apache-2.0. Synthetic workouts only in examples. Technogym, Precor, Life Fitness, Cybex, Hammer Strength and Matrix are trademarks of their owners. Pulse is not affiliated with or endorsed by them.
