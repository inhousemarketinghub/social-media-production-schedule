# Team, release 1: the Owner of a content, and "known in Notion" Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every content carries the name of one Owner, filled in by itself on both sides, and an Admin can switch on "nobody uses Schedule unless Notion knows them".

**Architecture:** One new column `lead` on every card (`sm_tasks`): the Notion person that "does it myself" means on that card. The shared rules read it before the Specialist of Settings, so every place that asks "who does this" follows without being touched. The Owner of a content is the `lead` of its open cards. A new table `sm_who`, written only by the sync's cloud function, says who each account is in Notion; `sm_current_role()` reads it when the switch is on.

**Tech Stack:** vanilla JS (`js/`), Supabase SQL (`supabase/migrations/`), Deno cloud functions (`supabase/functions/`), `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-26-team-design.md` (release 1 of 4).

## Global Constraints

- Label in the page and name of the Notion field: `Owner`. A calendar without that field is synced all the same.
- A card that is done keeps its `lead` for ever. Changing the Owner changes open cards only.
- An empty `lead` means the Specialist of Settings, as today. Settings keeps its Specialist until release 3.
- `js/schedule-rules.js` and its three copies (`notion-sync`, `mcp`, `reminders`) stay identical.
- Nothing is published: no migration applied, no function deployed, no push to main. Version in `index.html` and `claude.html` goes to `v=12`.
- No names of clients or colleagues, no email addresses in committed files; made-up people in tests.
- Every new hint in the page has buddy words (`data-say`).

## Review Focus

- A page that is still open with the old code saves a card: `lead` must survive (the old code never sends the column).
- The Owner is changed in Notion on a content that is Posted: nothing changes here and Notion gets the old name back.
- The Owner field in Notion is empty (just created, or cleared by a slip): the Owner here stays and is written back.
- The switch is on and Notion cannot be reached: people known before stay in; nobody is thrown out by a failed lookup.
- The only Admin is not known in Notion: they still reach People and can switch the rule off.

---

### Task 1: `lead` in the shared rules

**Files:** Modify `js/schedule-rules.js` (+ copy to `supabase/functions/{notion-sync,mcp,reminders}/schedule-rules.js`). Test `tests/schedule-rules.test.js`.

**Interfaces — Produces:**
- task field `lead` (string, a Notion person id or `''`), row column `lead`; `newRow` gives `lead: ''`.
- `whoKeys(t, specialist)`, `applyWho(row, keys, specialist, o)`: use `t.lead || specialist`.
- `ownerOf(list) -> string`: `lead` of the last open card in stage order; all done: of the last card.
- `setOwner(list, id) -> task[]`: the open cards with `lead: id` (only those that change).
- `planSave`: `info.lead` goes on new cards; a changed `info.lead` goes on open cards only; what new cards inherit is `ownerOf` of the content as it is by now, not the `lead` of whichever card was read.

- [ ] Tests first (fail): row round trip keeps `lead`; `whoKeys` of a personal card with `lead` names the lead, not the specialist; `applyWho` calls a card personal when its lead is among the keys; `ownerOf` (open cards win, all done → last); `setOwner` leaves done cards; `planSave` with a changed Owner writes open cards only, and a new stage gets the Owner.
- [ ] Implement, run `node --test tests/schedule-rules.test.js`, copy the file three times, commit.

### Task 2: the Owner in the editor, in Generate and on copies

**Files:** Modify `js/editor.js`, `js/profile.js` (a getter for the signed-in person's Notion id), `js/template-rules.js`, `js/template.js`, `css/app.css` only if the row needs it. Tests `tests/editor.test.js`, `tests/template-rules.test.js`, `tests/page-wiring.test.js`.

**Interfaces — Consumes:** Task 1. **Produces:** `Profile.person() -> string`; `ed.info.lead`; `TemplateRules` generate option `lead`.

- [ ] Tests first: `infoOf` gives `ownerOf`; a new content and a copy start with the signed-in person; the info form has a row `Owner` (`#eLead`, `data-i="lead"`) after Posting Date listing the Notion people, off when every card is done; generated cards carry `o.lead`.
- [ ] Implement. An empty `lead` shows the Specialist's name but stays empty until somebody picks. Commit.

### Task 3: the Owner both ways in the Notion sync

**Files:** Modify `supabase/functions/notion-sync/sync-rules.js`. Tests `tests/sync-rules.test.mjs`, `tests/sync-run.test.mjs`.

**Interfaces — Produces:** `FIELDS.owner = ['Owner', 'people']`, optional like `assetsDate`; `notionSide(...).owner` (at most one id), `.createdBy`; `scheduleSide(...).owner` (`[ownerOf || specialist]`).

- [ ] Tests first: no Owner field → synced as before; Owner here → written to an empty field; changed in Notion → open cards get it, done cards keep theirs; empty in Notion → stays here, written back; all cards done → Notion gets the old name back; a page made in Notion → Owner from the field, else from who made the page when the sync knows that person, else empty; "Shoot by" naming the content's Owner makes the shoot personal.
- [ ] Implement, commit.

### Task 4: who an account is in Notion, kept by the cloud

**Files:** Create `supabase/migrations/20270102_sm_team.sql`. Modify `supabase/functions/notion-sync/door.js`, `db.js`; `supabase/functions/mcp/door.js`, `tools.js`. Tests `tests/sql.test.mjs`, `tests/function-door.test.mjs`, `tests/notion-db.test.mjs`, `tests/mcp-door.test.mjs`.

**Interfaces — Produces:**
- column `sm_tasks.lead text not null default ''`; filled once for every card with the Specialist as `specialistKey` finds them.
- table `sm_who (email pk → sm_allowed_users, person text, linked boolean, seen_at)`; people read their own row, admins all; only the service key writes.
- `sm_current_role()`: with `settings.mustLink` true, someone who is not admin and has no `sm_who` row gets null.
- `sm_gate() -> jsonb { role, must, known }` for the signed-in account, never refused.
- `sm_settings_guard`: `mustLink` goes on only for an admin who has a `sm_who` row.
- `sm_people()` returns one more column `notion boolean`.
- action `me` of the sync: writes or removes the `sm_who` row; a linked Notion account the sync has never seen is looked up in Notion and, when it is a person of the workspace, added to `sm_notion_people`. A lookup that fails changes nothing.
- `db.saveWho(email, person, linked)`; MCP `add_content` puts the caller's `sm_who.person` in `lead`.

- [ ] Tests first, implement, commit.

### Task 5: the screen for someone Notion does not know, and the switch in People

**Files:** Modify `index.html`, `css/app.css`, `js/app.js`, `js/people.js`, `js/schedule-rules.js` (+ copies: `withDefaults` keeps `mustLink` only when true), `js/buddy-lines.js` if the hint needs words. Tests `tests/sign-in.test.js`, `tests/people.test.js`, `tests/page-wiring.test.js`, `tests/schedule-rules.test.js`.

- [ ] Tests first: with `{ must, known: false }` the schedule is not loaded for an editor; the screen offers Link Notion and Sign out, and People for an admin; once Notion knows them it goes on by itself. People shows "Not known in Notion yet" under a name, and a switch "Everyone must be known in Notion" that says who would be kept out and cannot be turned on by an admin Notion does not know.
- [ ] Implement, bump to `v=12`, run both test commands, walk the preview at 1280 and 375, commit.

### Task 6: one review of the whole branch, then fix what it finds
