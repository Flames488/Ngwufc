# Regression Ledger

The repository's executable modules are the `@ngwu/game-core`, `client`, and
`server` npm workspaces. Dependency evidence comes from the root `package.json`
workspace list and each consumer workspace's dependency on `@ngwu/game-core`.

## `@ngwu/game-core`

- **Downstream consumers:** `client`, `server`.
- **Acceptance command:** `npm run build --workspace=@ngwu/game-core`
- **Propagation rule:** Any change to simulation, match rules, or shared input
  and snapshot contracts requires the acceptance commands for both consumers:
  `npm run test --workspace=client && npm run typecheck --workspace=client &&
  npm run build --workspace=client` and the equivalent `server` commands.

## `client`

- **Downstream consumers:** None identified in the npm workspace graph.
- **Acceptance command:** `npm run test --workspace=client &&
  npm run typecheck --workspace=client && npm run build --workspace=client`
- **Propagation rule:** Client-only rendering or control changes require this
  command; shared-core changes follow the `@ngwu/game-core` propagation rule.

## `server`

- **Downstream consumers:** None identified in the npm workspace graph.
- **Acceptance command:** `npm run test --workspace=server &&
  npm run typecheck --workspace=server && npm run build --workspace=server`
- **Propagation rule:** Server-only changes require this command; shared-core
  changes follow the `@ngwu/game-core` propagation rule.

## Aggregate verification

`npm run test`, `npm run typecheck`, and `npm run build` are the repository's
aggregate acceptance commands. The last verified green base before the current
restart changes was `5a42e8f`.
