# SaitCampusFix

A campus repair desk for students, staff, technicians and dispatchers. Report an issue, check for similar reports, track repairs and review work before closing tickets.

This course demo uses fictional data. The repair assistant uses local rules to draft reports and find possible matches. The demo role switcher does not provide production authentication. Keep the services on localhost and use sample data only.

## Project structure

- [Frontend](frontend/) runs React and Vite on port 5173. Vite proxies requests under /api to the Java service.
- [Backend](backend/) runs a Java 21 Spring Boot REST API on port 8080.
- [Database](database/) contains PostgreSQL migrations and synthetic seed records. Maven packages both with the backend.

## Run on Windows

Use PowerShell 7, Node.js 22.12+ or 24, pnpm, JDK 21 and PostgreSQL 18. Set JAVA_HOME to your JDK. If PostgreSQL is outside the standard Windows installation directory, update the binary path in both database scripts.

From the repository root, start the API in one terminal.

~~~powershell
./start-backend.ps1
~~~

The script sets up a local PostgreSQL cluster on port 55432, generates private credentials under database/.local, runs Maven and starts the API. Check [API health](http://127.0.0.1:8080/api/health). For email testing, use a local SMTP sink on port 1025.

In a second terminal, install frontend dependencies and start Vite.

~~~powershell
cd frontend
pnpm install --frozen-lockfile
pnpm dev
~~~

Open [the repair desk](http://127.0.0.1:5173/). Choose Reporter, then New request and Help me report it. Try Possible match or Search offline to see how the assistant handles duplicate reports and unavailable search.

Stop each service with Ctrl+C. Run ./database/stop-local.ps1 from the repository root to stop the local database.

## Verification

~~~powershell
cd frontend
pnpm test
pnpm build
cd ../backend
./mvnw.cmd -B test
~~~

The Java unit tests do not require a running database. Keep local credentials, database files and environment files out of Git.
