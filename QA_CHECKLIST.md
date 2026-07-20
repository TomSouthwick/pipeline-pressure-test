# QA Checklist A–I

**Goal:** tick every case below before calling v0 QA done.

Status: `⬜` open · `✅` pass · `❌` fail · `➖` blocked

Last updated: 2026-07-17  
App under test: `http://localhost:3002` (Pipeline Pressure Test)  
Evidence: `npm test` (62 passing) + browser smoke (partial — browser MCP dropped mid-run)

---

## A. Sample happy path (P1)

| ID | Case | Status | Evidence |
|---|---|---|---|
| A1 | Salesforce sample → mappings review, **Run now →** | ✅ | Browser: Column mapping + Salesforce badge + Run now |
| A2 | HubSpot sample → mappings + quota pre-filled | ⬜ | Needs browser |
| A3 | Salesforce Run → score, categories, worst deals | ✅ | `scoring-engine.test.ts` SF fixture (score, categories, Northwind worst) |
| A4 | HubSpot Run → Coverage + weighted pipeline | ✅ | `scoring-engine.test.ts` HS + 800k quota |
| A5 | Mobile sample path usable | ⬜ | Needs narrow-viewport browser |

**Section:** 3/5

## B. Real upload path (P2)

| ID | Case | Status | Evidence |
|---|---|---|---|
| B1 | Valid CSV → confirm; never auto-runs | ⬜ | Needs browser (upload gate) |
| B2 | Auto-map ≤2 fixes for normal SF/HS export | ✅ | Auto-detection maps SF/HS fixtures fully |
| B3 | Upload copy: Confirm / Run diagnostic | ⬜ | Needs browser |
| B4 | Missing required fields disables Run | ⬜ | Needs browser |
| B5 | Late stages editable + affect flags | ⬜ | Partial: engine respects lateStages; UI edit needs browser |
| B6 | Quota optional; enables Coverage when set | ✅ | Engine: coverage N/A without quota; runs with quota |

**Section:** 2/6

## C. Engine forks

| ID | Case | Status | Evidence |
|---|---|---|---|
| C1 | Missing optional cols → skipped checks listed | ✅ | Skipped: Stuck in stage; late-stage when empty list |
| C2 | No quota → Coverage `na` | ✅ | SF sample coverage score null |
| C3 | CRM probability → `crm-probability` weighting | ✅ | SF/HS samples |
| C4 | Stage-map weighting when no probability | ✅ | New test: stage-map fixture |
| C5 | Late-stage + stale ranks high | ✅ | Northwind + forecast Commit → `late_stage_stale` |
| C6 | Insufficient data → null score, no fake 0 | ✅ | `insufficientData` + grade “Not enough data” |

**Section:** 6/6 ✅

## D. Result exploration (P3)

| ID | Case | Status | Evidence |
|---|---|---|---|
| D1 | Score reveal / dial | ⬜ | Needs browser |
| D2 | Category finding → deal filter | ⬜ | Needs browser |
| D3 | Explorer tabs distinct | ⬜ | Needs browser (`deal-filters.test.ts` covers filter helpers only) |
| D4 | Deal drawer reasons + strengths | ⬜ | Needs browser |
| D5 | Methodology shows ran/skipped + weighting | ⬜ | Needs browser |

**Section:** 0/5

## E. Exports

| ID | Case | Status | Evidence |
|---|---|---|---|
| E1 | Annotated CSV has annotation cols | ✅ | `exports.test.ts` `_RiskScore/_Flags/_Reasons` |
| E2 | PDF page 1: score + categories | ✅ | `exports.test.ts` 2-page doc for healthy run |
| E3 | PDF page 2: at-risk + methodology | ✅ | Same (2 pages) |
| E4 | Insufficient PDF safe fallback | ✅ | Single-page fallback when score null |

**Section:** 4/4 ✅ (data layer; download button click still worth a browser glance)

## F. Navigation / reset

| ID | Case | Status | Evidence |
|---|---|---|---|
| F1 | Header wordmark → clean landing | ⬜ | Needs browser |
| F2 | Back from result preserves mapping/quota/late stages | ⬜ | Needs browser |
| F3 | Analyse another file → clean landing | ⬜ | Needs browser |

**Section:** 0/3

## G. Errors / edges

| ID | Case | Status | Evidence |
|---|---|---|---|
| G1 | Non-CSV rejected | ⬜ | Needs browser (`isLikelyCsvFile`) |
| G2 | Empty CSV friendly error | ✅ | `csv.test.ts` empty headers throw |
| G3 | Corrupt CSV friendly error | ✅ | Malformed quoted throws `CsvParseError` |
| G4 | Sample fetch fail message | ⬜ | Needs browser / network stub |
| G5 | Odd date formats warn on confirm | ⬜ | Needs browser (`checkDateFormat` exists) |

**Section:** 2/5

## H. Trust / privacy

| ID | Case | Status | Evidence |
|---|---|---|---|
| H1 | No deal-row network upload on run | ⬜ | Needs Network tab during upload+run |
| H2 | Analytics only coarse fields | ✅ | Code: `track` payloads use `crm`, `scoreBucket`, `source`, `format` only |
| H3 | Sample = GET public CSV only | ⬜ | Needs Network tab (partially set up before MCP drop) |
| H4 | Trust footer on landing | ✅ | Browser: “Runs in your browser. Nothing is uploaded.” |

**Section:** 2/4

## I. Perf / a11y smoke

| ID | Case | Status | Evidence |
|---|---|---|---|
| I1 | Cold load &lt; ~2s | ⬜ | Needs measured load (Ready was ~237ms server-side; client TBD) |
| I2 | `prefers-reduced-motion` respected | ✅ | Code: `useReducedMotion` in hero, dial, result, confirm, header |
| I3 | Keyboard reaches drop zone / Run / downloads | ⬜ | Needs keyboard browser pass |

**Section:** 1/3

---

## Progress

- [ ] A complete (3/5)
- [ ] B complete (2/6)
- [x] C complete (6/6)
- [ ] D complete (0/5)
- [x] E complete (4/4)
- [ ] F complete (0/3)
- [ ] G complete (2/5)
- [ ] H complete (2/4)
- [ ] I complete (1/3)

**Overall: 20 / 41 cases passed**

### Remaining (browser-heavy)

Priority order to finish the goal:

1. **A2 → A3 UI → D1–D5 → E downloads** (sample → result → explore → export)
2. **HubSpot A2/A4 UI**, then **F1–F3** resets
3. **B1/B3/B4** upload gate + copy + required-field lock
4. **H1/H3** Network privacy
5. **G1/G4/G5**, **A5** mobile, **I1/I3** perf/keyboard
