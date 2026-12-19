# Handoff: Clear Air Window (WeMakeDevs x AWS WinterHacks)

## Where things stand (Sat 19 Dec 2026, ~13:20 IST)

- Hackathon: WinterHacks, theme "winter and the festive season". Submissions close **Sun 20 Dec 2026, 23:59 IST**. Target: submit by 21:00.
- Product: Clear Air Window. A web app that tells anyone, anywhere, the cleanest window in the next 24 hours to go out, on India's AQI scale, tuned to an activity preset. It always shows the best of the worst, with a warning sized to how bad that is.
- Builder: Arnav, solo, TypeScript, Linux.
- Design: `docs/clear-air-window-design.md` (exported from the Claude Doc). Approach A (Amplify Gen 2 end to end) was chosen by Arnav. The latest change (always show a window; presets set the warning level, not whether a window appears) was requested by Arnav and is written into the doc.
- Build plan: `docs/superpowers/plans/2026-12-19-clear-air-window.md` (audit fixes applied 19 Dec). Progress is the ticked boxes there and the git log.
- AWS access is set up: AWS CLI v2 and profile `amplify-admin` (from `aws login`) on the project account in ap-south-1. When it expires: `aws login --profile amplify-admin`.

## Hard rules from the hackathon

- Repo must be public; all commits after 17 Dec 08:00 IST. Starter templates are allowed.
- Must use AWS services, and AWS must be visible in the demo video.
- Submit: public repo, a demo video under 3:00 on YouTube (public or unlisted), and a writeup (problem, build, where AWS fits, AI tools used), through the WinterHacks form.
- Credit Open-Meteo, CAMS and GeoNames in the app footer and the README.

## Next steps, in order

1. Read `docs/clear-air-window-design.md` and the plan in full.
2. Continue the plan from its first unticked task.

## Open checks the design flags

- Done 19 Dec: the browser can call Open-Meteo's geocoding API directly (CORS allows any origin).
- Done 19 Dec: `time` strings are local ISO without an offset; `utc_offset_seconds` is carried in the cache (plan Task 4).
- Take the CPCB category colours from a CPCB source for `src/aqi.ts`.
- Handled in plan Task 5: the cache table lives in the function's stack and both functions use `resourceGroupName: 'data'`.

## Starter prompt for Claude Code

Paste this as your first message in Claude Code, from the new project folder:

```
I'm building "Clear Air Window" solo for the WeMakeDevs x AWS WinterHacks hackathon. The deadline is Sun 20 Dec 2026 23:59 IST and I want to submit by 21:00.
Read HANDOFF.md, docs/clear-air-window-design.md and docs/superpowers/plans/2026-12-19-clear-air-window.md first. The design and plan are approved; don't reopen their decisions unless something in them is impossible.
Then continue the plan from its first unticked task, in this session, test-first where the plan says so.
Stop and ask me before anything that costs money beyond the free credits, and before pushing to GitHub.
```
