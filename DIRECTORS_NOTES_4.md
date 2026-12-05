# Heron‑Pond‑Game‑3 — DIRECTOR’S NOTES 4
> **Core Build Rule:** We rebuild using complete, full file builds only. Never use small isolated snippets or partial patches.

## 📄 FULL FILE BUILDS ONLY
When updating the codebase, always supply the **entire complete file** (`game.js`, `index.html`, `style.css`).
- ❌ **No:** isolated code snippets, partial patches, or just the changed section
- ✅ **Yes:** the full, complete, ready‑to‑save file
This prevents mismatched, broken, or forgotten code from creeping into the project, and makes comparing versions much simpler.

## 🐛 NO NEW BUGS INTRODUCED DURING REBUILD
The absolute highest priority during every rebuild:
> **Do not introduce brand new bugs while fixing existing ones.**

Before any full file is considered finished:
1. All previously working core mechanics **must still work perfectly**
2. Every identified existing bug gets carefully resolved
3. Test that the game still starts, runs, and behaves exactly as it did, except for the intended fixes
4. Preserve the calm, gentle atmosphere at all times

## 📌 REMINDER OF ALL PREVIOUS NOTES
All earlier Director’s Notes, Improvements, and Dola Notes remain **guidelines**, not rigid laws.
Atmosphere, stability, and enjoyable play always come before strict optimisation or pedantic planning.
