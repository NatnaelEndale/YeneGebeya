# YeneGebeya Community Marketplace

A mobile-first community marketplace for AAU students to sell, give away, or exchange items. The planned platform also includes private messaging, comments, a community feed, and admin moderation.

## Project status

This repository currently contains the initial directory structure. Application code and runnable setup are not in place yet. The implementation brief in [`doc/Implementation and Task Allocation (Codex Brief).md`](doc/Implementation%20and%20Task%20Allocation%20(Codex%20Brief).md) is the source of truth for requirements, API contracts, ownership, and build order.

## Planned stack

- **Frontend:** React SPA with Vite, JavaScript, mobile-first layout
- **Backend:** FastAPI, Python 3.11+, Pydantic v2, SQLAlchemy 2.x
- **Database:** PostgreSQL 15+ with Alembic migrations
- **Authentication:** JWT bearer tokens with 24-hour expiry
- **Local infrastructure:** Docker Compose
- **Tests:** Pytest for the backend; Jest and React Testing Library for the frontend

## Repository layout

```text
backend/
  alembic/                 Database migrations
  app/
    core/                  Shared configuration, database, security, storage, and transaction services
    modules/               Feature modules, each with a tests/ directory
      users/               Profiles and authentication
      listings/            Listing management
      marketplace/         Browse and listing details
      giveaways/           Giveaway interests and handover
      exchanges/           Exchange proposals and completion
      messaging/           Conversations, messages, notifications
      social/              Feed and comments
      admin/                Reports and moderation
  tests/                   Cross-module and concurrency tests
frontend/
  src/
    api/                   Generated API client
    ui/                    Shared design-system components
    features/              Feature-specific frontend code
    pages/                 Page components
    app/                   Application shell and routing
docs/                      Project documentation
doc/                       Implementation brief and task allocation
```

## Development

Development commands and environment setup will be documented here when the application and Docker Compose configuration are added. Do not commit secrets; use the forthcoming `.env.example` as the configuration reference.

