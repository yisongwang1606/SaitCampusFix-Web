# SaitCampusFix frontend

React 19 and Vite 8. See the [setup guide](../README.md) for local services and prerequisites.

Run pnpm install --frozen-lockfile, then pnpm dev. The development proxy uses http://127.0.0.1:8080 by default. Set CAMPUSFIX_API_TARGET to use a different backend URL.

Run pnpm test for the workflow tests and pnpm build for the production bundle. The repair assistant simulates AI using local rules. See [asset credits](public/assets/tech/README.md).
