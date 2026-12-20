# Implementation and Task Allocation: Community Marketplace Platform

CoSc 3091, Group Two, AAU. Audience: Codex (or any coding agent) and the 8 team members. Source of truth for requirements is the SRS (FR-/NFR- IDs). This brief tells you HOW to build it and WHO builds what.

## 0. How to use this document

- You are working as ONE named owner at a time. Only edit files inside that owner’s module folders (section 4) unless a task says otherwise.
- Never change a table, schema or service signature owned by someone else. Open a GitHub issue tagged `contract-change` instead.
- Every task lists its requirement IDs. Implement exactly those, with the acceptance criteria from the SRS, and write the tests listed.
- If something is ambiguous, follow section 2 (Binding decisions). If still unclear, stop and ask; do not invent behavior.

Schedule (as of Dec 20, 2026): Alpha target Dec 20. Testing Dec 21 to 27. Release candidate Dec 31. Submit Jan 6, 2027.

## 1. Product and stack

Web app where users sell, give away, or exchange items, with private messaging, comments, a community feed and admin moderation. Pilot users: AAU students, mostly on phones.

| Layer | Choice |
| --- | --- |
| Frontend languages and libraries | JavaScript; React single-page application built with Vite. Jest and React Testing Library for frontend tests. Mobile-first (360 px minimum). |
| Backend languages and libraries | Python 3.11+; FastAPI, Pydantic v2, SQLAlchemy 2.x ORM. Pytest for backend tests. |
| Database | PostgreSQL 15+; Alembic for database migrations. |
| Auth | JWT bearer token, 24 h expiry, bcrypt or Argon2 hashing |
| Local development | Docker Compose to run the local stack. Team members should install Docker Desktop or Docker Engine with the Compose plugin. |
| Planned deployment | Vercel for the frontend and Render for the backend. This is the current plan and may be reconsidered as deployment constraints and requirements become clearer. |

The production database and image-storage hosting choices will be confirmed during deployment planning. The deployment plan may change if provider limits, availability, cost, or other constraints affect the project.

Out of scope (do not build): payments, delivery, WebSockets (use polling), email or SMS, valuation, recommendations, native apps, multi-party exchanges.

## 2. Binding decisions (resolve open issues; change only via Solomon)

1. **Area** is a fixed list in table `areas`, seeded by Solomon: Addis Ababa sub-cities (Addis Ketema, Akaki Kality, Arada, Bole, Gulele, Kirkos, Kolfe Keraniyo, Lemi Kura, Lideta, Nifas Silk-Lafto, Yeka) plus AAU campuses (Sidist Kilo, 6 Kilo, 5 Kilo, 4 Kilo, Sefereselam, Lideta, Tikur Ambessa, Commerce, Yared School of Music, and FBE). Users and listings reference `area_id`. (OI-02)
2. **Images**: local volume in dev; Cloudflare R2 Standard in production behind `storage.save(file) -> path` and `storage.url(path)` in `core/storage.py`. Its current free allowance is 10 GB-month, enough for the SRS's estimated 3 GB pilot requirement; Solomon must configure the account and bucket before Dec 20. (OI-03)
3. **Exchange completion needs both parties’ confirmation.** Each side sets its confirm flag; when both are true the proposal becomes Completed. Either party may Cancel while Accepted. (OI-04)
4. **In-app notifications are a Must** (a minimal list plus unread count). Every “inform the user” in the SRS means a call to `notify()`.
5. **Reserved listings cannot be set back to Available manually.** Only the giveaway cancel flow or exchange cancel flow may do that, through `set_listing_status`.
6. **Sale completion:** the owner marks a Sale listing sold. Listings carry `closed_reason` (`sold`, `given_away`, `exchanged`, `withdrawn`). Profile activity counts (FR-UM-08) are computed from `closed_reason` on Unavailable listings.
7. **Deleting a listing** is a soft delete (`removed = true`). It is blocked while Reserved. If it has Pending proposals or giveaway interests, those are closed and the affected users notified, in one transaction.
8. **Filters (FR-MP-05) are Must**, not Should.
9. **Categories** seeded: Books, Electronics, Clothing, Shoes, Beauty and Personal Care, Appliances, Other.
10. Prices are ETB, informational only. Email is never exposed through any public endpoint.

## 3. Roles and ownership

| Owner | Module | Requirements |
| --- | --- | --- |
| **Solomon** (lead) | `core/`, DB schema and migrations, seed, Docker, CI, deployment, integration, API client | NFR-PO, NFR-RE-02/03, NFR-SE-06 |
| **Natnael** | `users/`, `admin/` | FR-UM-01..09, FR-AD-01..08 |
| **Simretemedhn** | `listings/` | FR-LM-01..08 |
| **Lawgaw** | `marketplace/` | FR-MP-01..07 |
| **Semira** | `giveaways/`, `frontend/src/ui/` (design system) | FR-GA-01..07, NFR-US-02/04 |
| **Zufan** | `exchanges/`, test plan and QA | FR-EX-01..07 |
| **Yostina** | `messaging/` (incl. notifications) | FR-SI-01..04, FR-SI-09 |
| **Kedist** | `social/` (comments, feed), docs, coordination | FR-SI-05..08 |

Backup reviewer for each module is the next person in this table (Natnael is backed up by Simretemedhn, and so on; Kedist is backed up by Solomon). Every PR needs the backup’s review.

## 4. Repository layout

```
repo/
  docker-compose.yml  .env.example  README.md  AGENTS.md
  backend/
    alembic/  alembic.ini
    app/
      main.py
      core/        # Solomon: config, db, security, errors, storage, tx
      modules/
        users/      listings/   marketplace/   giveaways/
        exchanges/  messaging/  social/        admin/
          # each: models.py schemas.py router.py service.py tests/
    tests/         # cross-module and concurrency tests
    seed.py
  frontend/
    src/
      api/          # Solomon: generated client from OpenAPI
      ui/           # Semira: shared components
      features/     # one folder per module, owned by that module's owner
      pages/  app/
  docs/
```

Layer rules inside a module:

- `models.py`: SQLAlchemy tables. Only the owner edits.
- `schemas.py`: Pydantic request/response models. This is the API contract.
- `router.py`: thin; validates, calls service, returns schema. No business logic.
- `service.py`: business rules. The only file other modules may import from.
- Other modules may read another module’s tables (foreign keys, joins) but must NEVER write to them. Call that module’s service function.

## 5. Database schema (Solomon creates the initial Alembic migration for all tables)

All ids are integer primary keys. All timestamps are UTC `timestamptz`. Soft-deleted rows use `removed = true`.

| Table | Owner | Columns |
| --- | --- | --- |
| `areas` | Natnael | id, name (unique), active |
| `categories` | Natnael | id, name (unique), active |
| `users` | Natnael | id, full\_name, display\_name, email (unique), password\_hash, photo\_path, bio (300), area\_id FK, role (`user`/`admin`), status (`active`/`suspended`), suspension\_reason, created\_at |
| `reports` | Natnael | id, reporter\_id FK, target\_type (`listing`/`user`/`post`/`comment`), target\_id, reason (`spam`/`prohibited_item`/`scam_fraud`/`offensive`/`other`), details (500), status (`open`/`resolved`/`dismissed`), handled\_by FK, action\_taken, handled\_at, created\_at |
| `admin_actions` | Natnael | id, admin\_id FK, action, target\_type, target\_id, reason, created\_at |
| `listings` | Simretemedhn | id, owner\_id FK, title (100), description (2000), category\_id FK, condition (`new`/`like_new`/`good`/`fair`), type (`sale`/`giveaway`/`exchange`), price numeric(12,2) null, wanted\_description (500) null, area\_id FK, status (`available`/`reserved`/`unavailable`), closed\_reason null, removed bool, created\_at, updated\_at |
| `listing_images` | Simretemedhn | id, listing\_id FK, file\_path, thumb\_path, display\_order |
| `giveaway_interests` | Semira | id, listing\_id FK, user\_id FK, note (300), selected bool, created\_at; unique (listing\_id, user\_id) |
| `exchange_proposals` | Zufan | id, target\_listing\_id FK, proposer\_id FK, message (500), status (`pending`/`accepted`/`rejected`/`withdrawn`/`closed`/`completed`/`cancelled`), proposer\_confirmed bool, owner\_confirmed bool, created\_at, updated\_at |
| `exchange_offer_items` | Zufan | proposal\_id FK, listing\_id FK; composite PK |
| `conversations` | Yostina | id, user\_a\_id, user\_b\_id (always a < b), listing\_id FK null, last\_message\_at; unique (user\_a\_id, user\_b\_id, listing\_id) |
| `messages` | Yostina | id, conversation\_id FK, sender\_id FK, body (2000), sent\_at, read\_at null |
| `notifications` | Yostina | id, recipient\_id FK, type, link, read bool, created\_at |
| `posts` | Kedist | id, author\_id FK, body (2000), image\_path null, removed bool, created\_at |
| `comments` | Kedist | id, author\_id FK, listing\_id null, post\_id null (CHECK exactly one set), body (500), removed bool, created\_at |

Indexes: listings (status, type, category\_id, area\_id, created\_at desc), listings full-text or trigram on title and description, messages (conversation\_id, sent\_at), notifications (recipient\_id, read), reports (status, created\_at).

## 6. State machines (enforce in services, never in the UI only)

**Listing status:** `available` to `reserved` (giveaway recipient selected, or exchange accepted); `reserved` to `unavailable` (handed over, or exchange completed); `reserved` to `available` (giveaway selection cancelled, or exchange cancelled); `available` to `unavailable` (owner marks sold or withdrawn). The owner may not move a Reserved listing manually (decision 5).

**Exchange proposal:** `pending` to `accepted`, `rejected`, `withdrawn` (by proposer), or `closed` (another proposal on the same items was accepted). `accepted` to `completed` (both confirmed) or `cancelled` (either party).

**Reports:** `open` to `resolved` or `dismissed`.

## 7. Shared services (signatures are frozen; callers never reimplement)

| Function | Owner | Contract |
| --- | --- | --- |
| `get_current_user`, `require_user`, `require_admin` (FastAPI dependencies) | Natnael | Reject missing or expired tokens (401), suspended users (403), non-admins on admin routes (403) |
| `set_listing_status(db, listing_id, new_status, closed_reason=None)` | Simretemedhn | Locks the row (`FOR UPDATE`), validates against the state machine, raises `InvalidTransition`. Never commits. |
| `notify(db, user_id, type, link)` | Yostina | Inserts a notification. Never commits. |
| `storage.save`, `storage.url`, `images.process_upload(file)` | Solomon (storage), Simretemedhn (image processing) | Validate content type and size, resize to 1280 px long side, thumbnail at most 100 KB, random file names |

**Transaction rule (NFR-RE-03):** services receive the `db` session and never call `commit()`. The router-level handler (or one top-level service function) commits once at the end and rolls back on any exception. Solomon provides `core/tx.py` with a `transaction()` context manager and one worked example. Accepting an exchange and selecting a giveaway recipient must lock every involved listing row with `SELECT ... FOR UPDATE` in ascending id order (avoids deadlocks) before changing anything.

**Errors:** all errors return `{ "error": { "code": "STRING", "message": "plain English" } }`. Never leak stack traces. Generic login failure message only.

## 8. API contract

Base path `/api/v1`. JSON. Lists use `?page=1&page_size=20`. Auth routes marked (U) need `require_user`, (A) need `require_admin`, (O) need ownership checked in the service.

**users (Natnael)** `POST /auth/register`, `POST /auth/login`, `POST /auth/logout` (U), `GET /users/{id}` (public, no email), `GET /me` (U), `PUT /me` (U), `PUT /me/password` (U), `GET /areas`, `GET /categories`

**listings (Simretemedhn)** `POST /listings` (U), `PUT /listings/{id}` (O), `DELETE /listings/{id}` (O), `POST /listings/{id}/images` (O), `DELETE /listings/{id}/images/{image_id}` (O), `POST /listings/{id}/status` (O; allowed: mark sold, withdraw, available to unavailable only), `GET /me/listings` (U)

**marketplace (Lawgaw)** `GET /listings` (public; params `q`, `category_id`, `condition`, `type`, `area_id`, `page`), `GET /listings/{id}` (public detail: images, fields, owner card, plus `viewer_actions` flags the frontend uses to render the right action panel)

**giveaways (Semira)** `POST /listings/{id}/interest` (U), `DELETE /listings/{id}/interest` (U), `GET /listings/{id}/interests` (O), `POST /listings/{id}/select-recipient` (O, body `user_id`), `POST /listings/{id}/handover` (O), `POST /listings/{id}/cancel-selection` (O)

**exchanges (Zufan)** `POST /exchanges` (U; body target\_listing\_id, offered\_listing\_ids 1..5, message), `GET /exchanges?box=sent|received` (U), `GET /exchanges/{id}` (U, participants only), `POST /exchanges/{id}/accept|reject|withdraw|confirm|cancel` (participant rules per FR-EX)

**messaging (Yostina)** `POST /conversations` (U; body listing\_id; get-or-create), `GET /conversations` (U), `GET /conversations/{id}/messages?after_id=` (U, participants only; marks read), `POST /conversations/{id}/messages` (U), `GET /notifications` (U), `POST /notifications/{id}/read` (U), `POST /notifications/read-all` (U), `GET /notifications/unread-count` (U)

**social (Kedist)** `GET /listings/{id}/comments`, `POST /listings/{id}/comments` (U), `DELETE /comments/{id}` (author, or listing owner for listing comments), `GET /posts`, `POST /posts` (U), `DELETE /posts/{id}` (author), `GET /posts/{id}/comments`, `POST /posts/{id}/comments` (U)

**admin (Natnael)** `POST /reports` (U), `GET /admin/reports?status=open` (A), `POST /admin/reports/{id}/remove|dismiss` (A), `POST /admin/users/{id}/suspend|reinstate` (A), `POST|PUT /admin/categories`, `GET /admin/actions` (A)

Polling: the client fetches `GET /conversations/{id}/messages?after_id=<last>` every 10 s or less while a conversation is open, and `unread-count` every 30 s.

## 9. Frontend rules

- Mobile first: bottom tab bar on phones, top bar on desktop. No horizontal scroll at 360 px.
- All API calls go through `src/api/` (generated from OpenAPI). Never hand-write `fetch` with your own shapes.
- Use components from `src/ui/` (Button, Badge, FormField, Card, Modal, EmptyState, Layout). No custom CSS for buttons, badges or form fields.
- Listing type is always text plus colour. Destructive actions confirm. Errors appear next to the field in plain English. Empty states say what to do next. Escape all user text (React default; never use `dangerouslySetInnerHTML`).
- The listing detail page shell belongs to Lawgaw. It renders slots: `<GiveawayPanel>` (Semira), `<ExchangePanel>` (Zufan), `<MessageSellerButton>` (Yostina), `<ReportButton>` (Natnael), `<CommentsSection>` (Kedist). Each owner exports their panel from their `features/` folder.
- Guests see a login prompt on any non-read action and return to the same page after login (FR-MP-06).

## 10. Task allocation

Each task: ID, owner, deliverable, requirement IDs, depends on. Tests are part of every task (at least one automated test per Must requirement, NFR-MA-02).

### Solomon: foundation and integration

| ID | Task | Depends on |
| --- | --- | --- |
| S1 | Repo, `docker-compose.yml`, `.env.example`, README, lint and CI config, `AGENTS.md` pointing here | none |
| S2 | `core/`: config, DB session, error format, `tx.py`, storage stub, CORS | S1 |
| S3 | Full SQLAlchemy models and initial Alembic migration for all tables in section 5 | S1 |
| S4 | `seed.py`: areas, categories, one admin, demo users and listings | S3 |
| S5 | Stub routers returning fake data with final Pydantic schemas for every endpoint in section 8 (agree schemas with each owner first), OpenAPI export, generated frontend client | S2, S3 |
| S6 | Weekly integration, deployment (alpha Dec 20), HTTPS, daily backups and a tested restore (NFR-RE-02), uptime check (NFR-AV-01), local Docker fallback (NFR-AV-03) | all |

### Natnael: users and admin

| ID | Task | Requirements | Depends on |
| --- | --- | --- | --- |
| N1 | Registration, password rules, login, logout, JWT, suspension check on every request | FR-UM-01..04, 09, NFR-SE-01/02/07 | S2, S3 |
| N2 | `require_user` and `require_admin`; publish early, everyone depends on it | NFR-SE-03 | N1 |
| N3 | Profiles, public profile (no email), password change, activity counts from `closed_reason` | FR-UM-05..08, NFR-PR-01/02 | N2 |
| N4 | Areas and categories endpoints, admin category management | FR-AD-07 | N2 |
| N5 | Reports, admin queue, remove, dismiss, suspend, reinstate, admin action log, `<ReportButton>` | FR-AD-01..06, 08 | N2 |
| N6 | Frontend: register, login, profile, edit profile, admin pages | all above | S5, Semira UI |

### Simretemedhn: listings

| ID | Task | Requirements | Depends on |
| --- | --- | --- | --- |
| L1 | Listing create, edit (not type), delete (soft, with cascade rules from decision 7), field validation per type | FR-LM-01..03, 05, 06, 08 | N2 |
| L2 | Image upload, validation, resizing, thumbnails, random names | FR-LM-04, NFR-PE-03, SE-05 | S2 |
| L3 | `set_listing_status()` with row lock and state machine; publish early | FR-LM-07 | S3 |
| L4 | Owner endpoint for sold or withdrawn | FR-LM-07, decision 6 | L3 |
| L5 | Frontend: create and edit listing form (fields change with type), image uploader, My listings | all above | S5, Semira UI |

### Lawgaw: marketplace and SRS

| ID | Task | Requirements | Depends on |
| --- | --- | --- | --- |
| M1 | Browse (Available only, newest first, 20 per page), keyword search, filters | FR-MP-01, 02, 05, NFR-PE-02 | L1 |
| M2 | Listing detail endpoint with `viewer_actions` | FR-MP-03, 04, 07 | L1 |
| M3 | Frontend: home and browse, filters, detail page shell with slots, guest redirect | FR-MP-01..07 | S5, Semira UI |
| M4 | SRS revisions from the review (category list, survey limitations note, NFR scale mismatch, measurable NFR wording, filters to Must) | none | none |

### Semira: design system and giveaways

| ID | Task | Requirements | Depends on |
| --- | --- | --- | --- |
| D1 | Figma prototype and `src/ui/` component library; publish before others build screens | NFR-US-02/04 | none |
| G1 | Giveaway interest, withdraw, owner list | FR-GA-01, 02, 06, 07 | L1 |
| G2 | Select recipient (uses `set_listing_status` and `notify` in one transaction), handover, cancel selection | FR-GA-03..05, BR-03/04 | L3, Y2 |
| G3 | Frontend `<GiveawayPanel>` and interest list | all above | M3 |

### Zufan: exchanges and QA

| ID | Task | Requirements | Depends on |
| --- | --- | --- | --- |
| E1 | Propose with validations (own, available, 1..5 items, not own listing) | FR-EX-01, 02 | L1 |
| E2 | Accept (single transaction, locks, closes competing proposals), reject, withdraw | FR-EX-04..06, BR-03/04 | L3, Y2 |
| E3 | Both-party confirm to complete, cancel | FR-EX-07 | E2 |
| E4 | Sent and received lists and detail | FR-EX-03 | E1 |
| E5 | Frontend `<ExchangePanel>`, propose picker, My proposals | all above | M3 |
| E6 | Test plan, Postman collection, concurrency test (two simultaneous accepts, one wins), defect tracking, UAT script and scoring sheet | NFR-US-01, NFR-RE-03 | continuous |

### Yostina: messaging and notifications

| ID | Task | Requirements | Depends on |
| --- | --- | --- | --- |
| Y1 | Conversations (get-or-create per pair and listing), messages, read state, unread counts, participants-only access | FR-MP-07, FR-SI-01, 02, 04 | N2 |
| Y2 | `notify()` and notification endpoints; publish early | FR-SI-09 | S3 |
| Y3 | Polling endpoint with `after_id`, suspended-user handling | FR-SI-03 | Y1 |
| Y4 | Frontend: messages screens, `<MessageSellerButton>`, notification list and badge | all above | S5, Semira UI |

### Kedist: social, docs, coordination

| ID | Task | Requirements | Depends on |
| --- | --- | --- | --- |
| K1 | Listing comments and delete rules | FR-SI-05 | L1 |
| K2 | Posts, feed, post comments | FR-SI-06..08 | N2 |
| K3 | Frontend `<CommentsSection>` and feed page | all above | M3 |
| K4 | Task board, weekly minutes, risk register, UAT recruiting (5 to 10 students), reconcile function points (333 FP) with the plan’s size estimate, final report | none | none |

## 11. Build order

1. **Phase 1 (now to Dec 20):** S1, S2, S3, S5, D1, N1, N2, L3, Y2 first (everyone depends on these). Then N3, L1, L2, M1, M2. Deploy alpha Dec 20.
2. **Phase 2:** G1..G2, E1..E4, Y1, Y3, K1, and all frontend tasks.
3. **Phase 3 (Dec 21 to 27):** testing, defect fixing, UAT, performance and security checks. No new features after Dec 20 (critical fixes only).

If time runs short, cut in this order: FR-AD-08 dashboard, post and feed (FR-SI-06..08), listing comments, activity counts, then FR-SI-09 extras beyond the minimal list. Never cut a Must.

## 12. Definition of done (per task)

- Start from the shared `dev` branch. Make task branches named `feature/<task-id>-<name>` from `dev` and open reviewed PRs back to `dev`; follow the repository's configured PR rules. Solomon coordinates releases from `dev` to `main`.
- The PR receives the assigned backup review listed in section 3.
- Meets the SRS acceptance criteria for every listed requirement ID.
- Tests written and passing (Pytest or Jest), lint clean.
- OpenAPI output matches section 8; no schema change without an issue.
- Migration included if the schema changed (one migration at a time, never edit merged ones, rebase before generating).
- No secrets in the repo, input validated server-side, ownership or role check on every protected endpoint.

## 13. Non-functional targets to keep in mind

95% of API calls under 1 s at 50 concurrent users; browse usable in 3 s at 10 Mbps; images resized to 1280 px, thumbnails at most 100 KB; tokens expire in 24 h; five failed logins block an account for 15 minutes; HTTPS only; all screens work at 360 px; v1.0 has no critical open defects.

## 14. Rules for the coding agent

- Work on one task ID at a time and say which one in the PR title.
- Do not touch files outside the task owner’s module and `tests/`.
- Prefer calling the shared services in section 7 over writing similar logic.
- When a task depends on something not yet merged, code against the stub from S5 and do not reimplement the dependency.
- Do not add features, endpoints or tables not listed here. Propose them in an issue.

## 15. Contributor onboarding and shared workflow

1. **Use the existing setup.** The directory layout, dependency manifests, CI workflows, and Docker setup are already in the repository. Read and extend those files instead of creating duplicate setup or competing workflows.
2. **Read `AGENTS.md`.** It contains the current shared instructions for coding agents. Keep shared project context in this brief and `AGENTS.md` so team members and agents work from the same guidance.
3. **Find task details in `docs/`.** The task allocation, API contract, decisions, and project guidance are in this folder.
4. **Use the SRS Markdown baseline.** The exported SRS is `docs/SRS Document.md`. A PDF can be added if someone needs it to inspect diagrams or formatting.
5. **Use the declared dependencies.** Backend dependencies are in `backend/pyproject.toml`; frontend dependencies are in `frontend/package.json`. Do not add `uv.lock` while the dependency set is still changing. Add or update lockfiles when the team settles the dependency-management approach.
6. **Keep local environment settings local.** Copy `.env.example` to `.env`, set local values, and never commit `.env` or credentials.
7. **Document changes where they belong.** Put frontend-specific documentation in `frontend/`, backend-specific documentation in `backend/`, and cross-stack, API, or database documentation in `docs/`.
8. **Docker is recommended, not required.** Docker Desktop or Docker Engine with Compose is useful when supported by a device. If it is unavailable, use the documented local tools for the relevant stack.
9. **Respect module ownership.** Responsibilities overlap and shared contracts are sensitive. Work within the assigned module; coordinate with its owner before touching shared or cross-module code. For schema or service-signature changes, raise a `contract-change` issue.
10. **Integrate through `dev`.** Base task branches on `dev` and target PRs to `dev`. Do not push task work directly to `main`; follow the repository's PR rules. Solomon coordinates release merges from `dev` to `main`.
