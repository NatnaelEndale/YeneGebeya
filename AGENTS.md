# Repository guidance

## Source documents

- `docs/SRS Document.md` is the functional and non-functional requirements baseline.
- `docs/Implementation and Task Allocation (Codex Brief).md` defines the build approach, ownership, API contracts, and binding decisions. Where it resolves an SRS open issue, follow the brief and update the SRS through the assigned documentation task.

## Team workflow

- Work on one task ID at a time and include it in the PR title.
- Use branches named `feature/<task-id>-<short-name>`.
- Keep edits within the task owner's module and shared `tests/`, except for tasks that explicitly own shared files.
- Do not change another module's schema, table, or service signature. Raise a `contract-change` issue first.
- Services receive the database session and do not commit. Use the shared transaction helper.
- Every PR needs review from the backup reviewer listed in the implementation brief.
- Do not commit credentials, local `.env` files, uploaded files, or generated build output.

## Completion

- Meet the task's SRS acceptance criteria and include the required tests.
- Keep API schemas consistent with the implementation brief and published OpenAPI contract.
- Include a migration for schema changes; do not edit a migration after it has merged.
- Validate ownership, roles, and input on the server.
