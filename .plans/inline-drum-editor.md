# Inline Drum Editor Implementation Plan

> **For Hermes:** Use subagent-driven-development skill to implement this plan task-by-task.

**Goal:** Let teachers edit drum hits in the rendered score and explicitly save a non-destructive, conflict-safe edit overlay that changes future playback without rewriting the uploaded tab file.

**Architecture:** alphaTab remains the renderer and in-memory score model. A compact list of validated drum-note operations is stored in each tab's `config.json`; `Tab.vue` applies the list after alphaTab loads the original source file, then re-renders the selected track. This deliberately avoids exporting the mutated score back to Guitar Pro or MusicXML because this project only uses alphaTab's AlphaTex exporter and does not have a verified lossless exporter for every supported tab format.

**Tech Stack:** Vue 3 Options API, alphaTab 1.8.4, Hono, Deno KV/SQLite, Zod 4, Deno test, Playwright.

---

## Current Context And Decisions

- Tabs are directory-backed. `backend/tab.ts` reads and writes `tabs/<id>/config.json`, while source notation stays at `tabs/<id>/<tab.filename>`.
- `ConfigJSONSchema` currently strips unknown fields. The edit overlay must therefore be added to `backend/zod.ts`, not appended ad hoc to JSON.
- There is no tab owner in the data model. Existing authenticated users can mutate tab metadata, files, audio, and YouTube data. This feature must not claim owner-only authorization without first introducing ownership and migrating existing tabs.
- For the initial release, **teachers only** may change drum notation. Learners remain read-only, including for assigned tabs. This follows the existing role model and avoids a tab-ownership migration.
- A revision integer belongs to the overlay, starts at `0`, and increments when a teacher saves a new complete operation list. Requests must include the revision last read; mismatches return `409`.
- The editor supports only MIDI drum pitches already represented by the app's drum legend: kick `36`, snare `38`, closed hi-hat `42`, open hi-hat `46`, foot hi-hat `44`, low/floor tom `41`, low tom `45`, high tom `48`, crash `49`, and ride `51`. All saved notes use fixed velocity `95` and normal articulation. Do not add velocity/articulation controls until alphaTab serialization semantics are verified.
- An operation identifies a beat by stable score-model coordinates `{ trackIndex, staffIndex, barIndex, voiceIndex, beatIndex }` and replaces **only the supported drum pitches** in that beat. Unsupported notes are retained. This is safer than individual add/remove patches when an editor retries a save.
- "Discard" means restore the last persisted overlay in memory. The source tab bytes never change, so there is no server-side draft file, expiry process, or shutdown cleanup.

## API Contract

Add these types in `shared/api/ports.ts` and matching schemas in `backend/zod.ts`:

```ts
type DrumBeatAddress = {
    trackIndex: number;
    staffIndex: number;
    barIndex: number;
    voiceIndex: number;
    beatIndex: number;
};

type DrumBeatEdit = DrumBeatAddress & {
    pitches: number[];
};

type DrumEdits = {
    revision: number;
    beats: DrumBeatEdit[];
};
```

Expose two authenticated routes through a new shared route module:

| Method | Path | Request | Success | Failure |
| --- | --- | --- | --- | --- |
| `GET` | `/api/tab/:id/drum-edits` | none | `{ ok: true, drumEdits }` | `400` not logged in/not a teacher/not found |
| `PUT` | `/api/tab/:id/drum-edits` | `{ revision, beats }` | `{ ok: true, drumEdits }` | `400` invalid/non-drum target; `409` stale revision |

`PUT` replaces the complete edit list atomically. Validate numeric indices are non-negative integers, reject duplicate beat addresses, cap the request at 2,000 edits, and restrict each `pitches` array to unique supported MIDI pitches. The backend cannot validate score bounds without parsing the source; client-side application must reject an invalid address and surface a recoverable error rather than silently applying it to a different beat.

## Implementation Tasks

### Task 1: Prove and isolate alphaTab score mutations

**Objective:** Establish one small frontend helper that resolves a beat address and replaces supported drum notes while retaining all other notes.

**Files:**
- Create: `frontend/src/drum-editor.ts`
- Test: `test/drum-editor_test.ts`

**Step 1: Write failing unit tests**

Cover `resolveBeat(score, address)` returning the expected beat and `replaceDrumNotes(beat, pitches, alphaTab)` doing all of the following:

- creates a note with the requested percussion pitch and fixed velocity;
- removes only an existing supported pitch not in `pitches`;
- preserves unsupported notes on the beat;
- rejects missing tracks, staves, bars, voices, or beats;
- does not create duplicate pitches when the request repeats one.

Use a minimal score-like object for address resolution. For model mutation, construct real alphaTab model objects only after confirming the installed package's note constructor and percussion fields in a one-off local test. Do not add a brittle browser-only test for this behavior.

**Step 2: Run the focused test**

Run: `deno test --allow-all test/drum-editor_test.ts`

Expected: FAIL because the helper does not exist.

**Step 3: Implement the helper**

Export `SUPPORTED_DRUM_PITCHES`, `resolveBeat`, `getSupportedDrumPitches`, and `replaceDrumNotes`. Keep alphaTab-specific model construction in this file so `Tab.vue` only coordinates UI state. Use the actual alphaTab public API confirmed in Step 1; do not mutate private renderer internals or DOM glyphs.

**Step 4: Re-run the focused test**

Run: `deno test --allow-all test/drum-editor_test.ts`

Expected: PASS.

### Task 2: Persist validated overlays and revisions

**Objective:** Store a bounded complete edit overlay in `config.json` and reject competing saves.

**Files:**
- Modify: `backend/zod.ts:106-110`
- Modify: `backend/tab.ts:387-400`
- Modify: `shared/api/ports.ts:120-127`
- Create: `backend/drum_edits.ts`
- Test: `backend/drum_edits_test.ts`

**Step 1: Write failing persistence tests**

Test `getDrumEdits(id)` returns `{ revision: 0, beats: [] }` for a pre-feature tab. Test `saveDrumEdits(id, expectedRevision, beats)` writes the full list, increments revision to `1`, and rejects a second save with `expectedRevision: 0` using a typed stale-revision error. Test invalid/duplicate addresses and pitches are rejected by Zod before the config write.

**Step 2: Run the focused test**

Run: `deno test --allow-all backend/drum_edits_test.ts`

Expected: FAIL because the overlay schema and persistence functions do not exist.

**Step 3: Add schema and atomic config update**

Add `DrumBeatAddressSchema`, `DrumBeatEditSchema`, and `DrumEditsSchema`. Add `drumEdits: DrumEditsSchema.default({ revision: 0, beats: [] })` to `ConfigJSONSchema` so all existing configs load unchanged. In `backend/drum_edits.ts`, use the existing per-tab `updateConfigJSON` queue to compare `expectedRevision`, replace `config.drumEdits.beats`, increment the revision, and return the new object.

**Step 4: Re-run the focused test**

Run: `deno test --allow-all backend/drum_edits_test.ts`

Expected: PASS.

### Task 3: Add teacher-only drum-edit HTTP routes

**Objective:** Make saved overlays available only to authenticated teachers, with a real `409` conflict response.

**Files:**
- Create: `shared/api/drum-edit-routes.ts`
- Modify: `shared/api/ports.ts`
- Modify: `backend/main.ts:33,157-224`
- Test: `shared/api/drum-edit-routes_test.ts`

**Step 1: Write failing route tests**

Use the existing dependency-injected route pattern. Verify:

- anonymous and learner `GET`/`PUT` requests fail;
- a teacher can read an empty overlay and save a valid one;
- malformed bodies return `400`;
- stale persistence error maps to `409`, preserving `{ ok: false, msg }` response shape;
- the persistence port is not called when role validation fails.

**Step 2: Run the focused test**

Run: `deno test --allow-all shared/api/drum-edit-routes_test.ts`

Expected: FAIL because the route module does not exist.

**Step 3: Implement route wiring**

Add a `DrumEditPort` and `DrumEditRouteDependencies` to `shared/api/ports.ts`. Mirror `requireTeacher` from `shared/api/teaching-routes.ts`; do not use frontend visibility as authorization. Mount the route module in `backend/main.ts`, wiring `get` and `save` to `backend/drum_edits.ts`. Keep all current general tab mutations unchanged in this feature; widening this work to repair their authorization needs a separate decision and migration plan.

**Step 4: Re-run the focused test**

Run: `deno test --allow-all shared/api/drum-edit-routes_test.ts`

Expected: PASS.

### Task 4: Build the inline beat editor

**Objective:** Let a teacher select a drum beat, toggle supported instruments, preview the mutation, and save/discard the overlay.

**Files:**
- Create: `frontend/src/components/DrumNoteEditor.vue`
- Modify: `frontend/src/pages/Tab.vue:1-15,24-99,735-744,755-826,1659-1864`
- Modify: `frontend/src/auth-client.ts:8-11`
- Test: `frontend/e2e/drum-editor.spec.ts`

**Step 1: Expand auth client data without changing session semantics**

Expose a `getCurrentSession()` helper that returns the existing Better Auth session data, then set `userRole` in `Tab.vue` from `/api/me` or the existing returned role source. The Edit button must be shown only when `userRole === "teacher"`, the selected track is a drum track, and the source is not a `.txt` tab.

**Step 2: Load and replay persisted changes**

After `scoreLoaded` has set `selectedTrack`, fetch `/api/tab/:id/drum-edits` for a teacher. Replay each edit through `replaceDrumNotes`; if an address cannot resolve, leave that edit unapplied, show a single warning naming the stale edit, and retain it in the saved overlay. Re-render the selected track after successful replay. Keep loading playable for regular viewers if the edit endpoint fails.

**Step 3: Add selection and editing controls**

Use alphaTab's existing `beatMouseDown` event. In edit mode, pause playback, resolve the clicked model beat, and pass its current supported pitches to `DrumNoteEditor`. The component renders the ten fixed instruments as accessible toggle buttons plus Save and Discard actions. It emits the complete selected pitch set; it does not reach into `window.api`.

**Step 4: Keep UI state and score state aligned**

When a pitch changes, update the in-memory score immediately via the helper, replace or remove that beat's entry in a local `Map` keyed by address, and re-render only the selected track. A beat with no edited supported pitches remains a saved edit so it can intentionally clear a drum beat. Disable track switching and the editor controls while a save is in flight. Preserve the existing audio source, playback range, mute/solo state, and speed; do not call `load()` for a local preview.

**Step 5: Save, conflict, and discard behavior**

On Save, `PUT` the complete local edit list with the last fetched revision. On success, replace local state/revision with the response and show a success notification. On `409`, retain local edits, show a conflict notification, and offer only an explicit Reload action that reloads server edits and replays them; never overwrite automatically. On Discard, restore the last persisted list by replaying the original tab through the existing `load(selectedTrack)` path, after preserving the current playback settings using the existing `savedPlaybackRange` mechanism.

**Step 6: Add Playwright coverage**

Create authenticated teacher and learner fixtures using the HTTP registration/sign-in pattern from `backend/main_test.ts`. Cover teacher visibility, learner absence, selecting a beat, toggling kick/snare, previewing changed `window.api.score`, successful save surviving a page reload, discard restoring saved state, and a mocked `409` retaining unsaved changes. Keep test selectors role- and accessible-name-based.

### Task 5: Validate integration and regressions

**Objective:** Confirm the new overlay does not affect normal tab playback, source bytes, or existing workflows.

**Files:**
- Modify if needed: `backend/main_test.ts`
- Modify if needed: `frontend/e2e/helpers.ts`

**Step 1: Add source-file invariance coverage**

In `backend/main_test.ts`, create a tab, save a drum overlay through the authenticated teacher route, then assert the bytes at `getTabFilePath(await getTab(id))` equal their original value while `getDrumEdits(id)` returns the saved operation.

**Step 2: Run backend suite**

Run: `deno task test`

Expected: all existing and new backend tests pass.

**Step 3: Run browser suite**

Run: `deno task e2e`

Expected: existing player tests and `drum-editor.spec.ts` pass.

**Step 4: Run static checks**

Run: `deno task check`

Expected: formatting, lint, type checks, and frontend formatting pass.

**Step 5: Manual smoke test**

Run: `deno task dev`

Verify in a browser: a teacher can edit an existing drum track; an assigned learner cannot see controls; changing track/audio retains a saved overlay; reload keeps edits; and the tab-file replacement workflow still works.

## Files Likely To Change

- `backend/zod.ts`
- `backend/tab.ts`
- `backend/drum_edits.ts`
- `backend/drum_edits_test.ts`
- `backend/main.ts`
- `backend/main_test.ts`
- `shared/api/ports.ts`
- `shared/api/drum-edit-routes.ts`
- `shared/api/drum-edit-routes_test.ts`
- `frontend/src/drum-editor.ts`
- `test/drum-editor_test.ts`
- `frontend/src/components/DrumNoteEditor.vue`
- `frontend/src/pages/Tab.vue`
- `frontend/src/auth-client.ts`
- `frontend/e2e/drum-editor.spec.ts`

## Risks And Acceptance Criteria

- alphaTab's mutable model API must be verified against the installed 1.8.4 package before committing the helper; pin the exact constructor usage in the test rather than reaching into private fields.
- Overlays are intentionally tied to source score indices. Replacing the tab file can invalidate them. On successful `/replace`, clear `config.drumEdits` and increment its revision, with an explicit UI warning before upload. This prevents edits applying to unrelated beats.
- The overlay only changes supported drum pitches. It must preserve guitar notes, unsupported percussion, timing, tuplets, rests, tempo, and sync metadata.
- No one can save an overlay as a learner or without a session.
- A stale client receives `409` and cannot silently replace another teacher's saved edits.
- Saving an overlay leaves the source tab file byte-identical.
- Existing `deno task test`, `deno task e2e`, and `deno task check` remain green.
