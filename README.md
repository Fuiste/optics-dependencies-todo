# Optics + Dependencies Todo

A small React Router v7 Framework Mode Todo app showing how
[`@fuiste/optics`](https://fuiste.github.io/optics/) and
[`@fuiste/dependencies`](https://fuiste.github.io/dependencies/) fit inside a
real-ish frontend without becoming a framework-shaped invoice.

The app is intentionally compact. The kitchen sink lives in the domain and
service wiring, not in a vast component taxonomy that makes everyone sad.

## Run It

```bash
pnpm install
pnpm dev
```

Useful checks:

```bash
pnpm typecheck
pnpm test
pnpm build
```

## What It Demonstrates

### `@fuiste/optics`

The Todo domain in `app/domain/todo.ts` uses optics for immutable state updates:

- `Lens` for required fields like `todos`, `filter`, `title`, `notes`, and
  `status`.
- `Traversal` plus `each` for editing matching todos and bulk-completing the
  currently visible list.
- `guard` prisms for the `active` and `completed` status union.
- `Getter` and `Fold` for derived stats and visible todo extraction.

The point is boring in the best way: nested immutable updates without object
spread archaeology.

### `@fuiste/dependencies`

The service graph in `app/services/todo-app.ts` wires:

- `Config`
- `Clock`
- `IdGenerator`
- `TodoRepository`
- `TodoService`

The live graph uses localStorage with an in-memory fallback for build-time SPA
rendering. Tests use `override` to replace clock, id generation, and repository
state without mutating global containers. Spooky action at a distance remains
out of scope, mercifully.

### React Router v7

The app uses React Router Framework Mode with SPA output:

- `app/routes.ts` declares the route tree.
- `clientLoader` reads the current Todo state through the service graph.
- `clientAction` handles add, toggle, edit, delete, reset, and bulk-complete
  form submissions.
- Routes drive list filters and selected detail state:
  - `/`
  - `/filters/active`
  - `/filters/completed`
  - `/projects/:projectId`
  - `/todos/:todoId`

## Notes

State persists in `localStorage` under `fuiste.optics-dependencies.todo`.
Use **Reset seed** in the UI to restore the seeded demo data.
