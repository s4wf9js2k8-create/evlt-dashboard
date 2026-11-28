# Dashboard configuration review

Development branch: `feature/dashboard-configuration`.
Original checkpoint: `045cd330ed7d9e4bc7e255a5fe86eda1a0149559`.
Local backup branch: `backup/pre-dashboard-configuration`.
Local checkpoint tag: `checkpoint/pre-dashboard-configuration`.
Released on 2026-11-28 after the user explicitly authorised production deployment.
Firebase rules and saveDashboardConfiguration were deployed before merging PR #16
and publishing through GitHub Pages. Initial Simple configuration (revision 1)
was then saved with before/after audit history under the authenticated Google
project administrator identity, labelled as a release initialisation. A conditional
ETag write ensured no existing configuration was overwritten. Operational records
were not changed.

## Inventory and integration

The repository is a classic JavaScript dashboard, with Vite packaging, Firebase Auth,
Realtime Database, Storage, Messaging and callable Cloud Functions. Supporting
workspaces include calendar, daily tools, operations/bookings/fleet, archives,
assignment controls, document scanning, loft maps, permissions and Microsoft 365.
The public booking-request page and unrelated Channel Systems functionality are unchanged.

Existing routes, taken from ALL_PAGES and ACCOUNT_ACCESS_PAGES:

- dashboard: Dashboard (Home in Simple)
- clock: Clock In/Out
- calendar: Attendance & Hours (Calendar in Simple)
- clockLogs: Clock Log Records
- memberVisits: Membership Entries
- incidents: Incident & Defect Log
- competency: Qualifications Matrix
- volunteers: Volunteers
- actions: Actions (Tasks in Simple)
- maintenance: Maintenance & Fleet (Fleet in Simple)
- events: Events & Bookings
- eurotunnel: Eurotunnel N Gauge
- suppliers: Suppliers
- enquiries: Enquiries
- documents: Documents
- notes: Notes
- gallery: Photo Gallery
- archives: Historical Archives
- notifications: Notification Centre
- help: Help & Tutorials
- myAccount: My Account (essential, existing permission checks retained)
- settings: Settings & Permissions (essential, System Administrator only)

Authentication and Home cannot be disabled. Help is an optional session module.
Navigation uses the existing sidebar, including its existing mobile presentation.
userHasAccess applies module availability before existing role checks, including for
administrators. navigate retains its existing access guard. Search and Your day
shortcuts use that same access predicate. Composite shortcuts to disabled pages
are also hidden. Feature availability does not grant read or edit permissions.

Existing home sections: Operations alerts, Your day, Today's running trains,
Daily safety inspections, Operations totals, Volunteer hours, Railway layout workspace.
Additional visibility controls target existing contents: Track Walk and Test Run
within safety inspections; Outstanding Tasks and Upcoming Events within Your day.
There is no separately named Noticeboard implementation in this checkout: Simple
retains Operations alerts and its existing personalised/custom banners. Confirm this
matches trustees' intended Noticeboard before release.

Simple enables exactly Home, Calendar, Volunteers, Documents, Tasks and Fleet,
plus essential account/admin functions. It retains alerts, Your day, both safety
checks and both Your day summaries. Full enables everything. Custom allows individual
changes. Child switches require their parent section; Test Run retains its existing
passed Track Walk requirement. Volunteer hours depends on Calendar; running trains
on Fleet; outstanding tasks on Actions. Events summaries can use shared Calendar
data without exposing Events & Bookings. Existing permissions still determine data
availability. No database subscriptions or shared data permissions are removed when
a module is hidden, avoiding broken shared dependencies.

The existing saved widget order at EVLT_ADMIN_DB/dashboardConfig/order is retained until changed. Widget move controls now participate in the same draft, confirmation, atomic save and history as other settings.
No operational module, record collection, styling or workflow implementation was removed.
The former immediate-save widget editor is replaced by the reviewed draft/save editor.

## Storage, security and history

New isolated Realtime Database namespace:

- EVLT_DASHBOARD_CONFIGURATION/current: {config, revision}
- EVLT_DASHBOARD_CONFIGURATION/history/{pushId}: {uid, email, at, previous, next}

Approved verified accounts can read current configuration. Only verified System
Administrators can read history. Database rules deny every client write to this
namespace. saveDashboardConfiguration independently checks verified authentication
and EVLT_SYSTEM_ADMIN_UIDS, validates settings, and transactionally saves current
configuration and history. Stale revision saves fail without overwriting another
administrator. History is retained; the UI loads the last 30 changes. Restore previous
loads a historical configuration into a draft, then requires normal confirmation/save.
No reusable general dashboard audit logger was found; history is isolated from the
existing specialised access/operations persistence infrastructure.

Missing/invalid configuration uses Full for backward compatibility. Listener errors
retain the last loaded value (Full if none loaded) and show a notice. Configuration
is never trusted for authorisation. Live subscriptions apply successful saves across
signed-in devices. Changes are not optimistic; failed saves retain the draft.
Drafts remain in memory during navigation, are marked unsaved, and warn before leaving
or closing the tab. Refreshing after confirmation discards the draft.

## Affected files

- app.js: settings integration, navigation guard, labels, existing widget visibility,
  subscription lifecycle; replaces the former widget settings editor.
- dashboard-configuration.js: shared configuration listener, draft UI, history, saving.
- functions/dashboard-model.js: shared route/widget registry, presets and validation.
- functions/index.js: administrator-only transactional callable.
- database.rules.json: adds only the isolated configuration subtree.
- daily-tools.js: visibility markers on existing summaries and Calendar shared data.
- usability.js: unsaved draft protection and existing Settings section jump target.
- index.html: loads the two new scripts before app.js.
- vite.config.ts: copies classic scripts into dist; Vite otherwise leaves their
  references in HTML without emitting the files, including pre-existing scripts.
- tests/dashboard-configuration-emulator.integration.mjs: actual rules and callable integration check.
- tests/dashboard-configuration.test.mjs: presets, registry parity, permission
  composition, malformed values, save authentication, stale edits and history tests.

## Verification and remaining checks

Passed: npm run build; npm run lint; node --test tests/*.test.mjs
functions/*test.mjs; each tests/*.test.cjs run with Node; git diff --check.
Unit tests exercise the actual save handler with mocked database/authentication.
The separate Firebase emulator check also passed against production rules and the
actual callable handler: verified/approved read isolation, denied client writes
(including administrators), private history, persistence across connections, restoration,
concurrent administrator saves, stale revision rejection and record preservation.
It uses synthetic authentication fixtures, not deployed callable token verification. Existing operational-form and persistence checks pass.
Local browser fixture checks at 1280px and 390px passed preset selection, automatic
Custom mode, discard, and no horizontal overflow; this is not authenticated end-to-end
testing of the whole dashboard. Vite still prints its expected classic-script
warnings; packaging now includes those files.

Still required before release: authenticated desktop/mobile tests of full workflows, including Test Run/Track Walk;
real two-device persistence and concurrent administrator tests; trustee confirmation
that existing alerts/banners satisfy Noticeboard; review and approval. The UI, callable and rules have now been released. The live callable rejects
unauthenticated requests with HTTP 401; GitHub Pages deployment succeeded; the
served configuration script matches the reviewed implementation; an independent
Firebase CLI read confirms Simple mode is saved. Existing Cloudflare Worker checks
also fail on the unchanged baseline; this release uses the successful GitHub Pages
deployment and the Firebase deployment.

Review preservation using git diff checkpoint/pre-dashboard-configuration and verify
all existing data collections and operational implementations remain intact.

Run the new emulator check with:

```sh
firebase emulators:exec --only database --project demo-evlt-operations --config firebase.operations-test.json "node tests/dashboard-configuration-emulator.integration.mjs"
```

In this workspace, proxy variables had to be removed for the local emulator connection.
