# Personal Information System — Serverless CRUD & SQL DBMS

## Problem Statement

Lightweight CRUD record-management apps frequently suffer from two engineering pitfalls: client-side Stored XSS from rendering database rows with unescaped `innerHTML`, and fragile serverless handlers that lack input validation, conflict handling, or a local execution/test harness independent of production cloud credentials.

**Personal Information System** pairs a clean HTML/CSS/JS frontend with a parameterized PostgreSQL (`pg`) serverless REST API (`api/profiles.js`), enforcing strict server-side validation, `23505` unique-email conflict mapping (`409 Conflict`), XSS-safe DOM rendering (`textContent`), and a local Node.js server + automated benchmark harness.

## System Architecture

```mermaid
flowchart LR
    Browser["Web Client (public/index.html, script.js, styles.css)"] -->|"GET / POST / PUT / DELETE /api/profiles"| Router{"Runtime Host"}
    Router -->|"Production"| Vercel["Vercel Serverless Function (api/profiles.js)"]
    Router -->|"Local Dev / CI"| NodeSrv["Local Node Server (server.js)"]
    Vercel -->|"Parameterized SQL ($1..$5)"| PG["PostgreSQL / Supabase (schema.sql)"]
    NodeSrv -->|"Mocked or Local PG"| PG
```

## Key Engineering Fixes & Improvements

- **Eliminated Stored XSS in [public/script.js](public/script.js)**: Replaced raw `innerHTML` string interpolation and inline `onclick='editProfile(...)'` attributes with `document.createElement`, `textContent`, and `addEventListener`, plus client-side live search filtering and error banner handling.
- **Hardened [api/profiles.js](api/profiles.js)**: Added field normalization, email format & phone length validation (`400 Bad Request`), positive integer ID checks, PostgreSQL `23505` duplicate-email handling (`409 Conflict`), and `405 Method Not Allowed` responses.
- **Local Server & Automated Benchmark**: Added zero-dependency [server.js](server.js) (`npm start`) and [tests/benchmark.js](tests/benchmark.js) (`npm test`) to verify all CRUD/error paths and measure HTTP API latency.

## Evaluation & Benchmark Results

Measured locally on Node.js v24.20.0 via `npm test` (`node tests/benchmark.js`):

| Check / Benchmark | Measured Result | Scope / Notes |
| --- | --- | --- |
| `schema.sql` DDL Verification | **PASS** (`SERIAL PK`, `UNIQUE NOT NULL email`, `TIMESTAMP`) | Verified via static regex assertions |
| Missing `DATABASE_URL` Guardrail | **PASS** (HTTP `500`) | Confirms clean error JSON when unconfigured |
| API CRUD & Validation Assertions | **9 / 9 passed** | `POST` (`201`, `400`, `409`), `GET` (`200`), `PUT` (`200`), `DELETE` (`200`, `404`), `PATCH` (`405`) using in-memory `pg.Client` mock |
| HTTP API Benchmark (200 reqs) | **p50 = 11.561 ms**, **p95 = 19.237 ms**, **84.1 req/s** | Alternating `POST` + `GET` against `server.js` with mocked `pg.Client` |

> **Scope Note**: Functional and throughput measurements use an injected in-memory `pg.Client` mock because no live Supabase/PostgreSQL `DATABASE_URL` was attached during offline CI evaluation.

## Exact Terminal Output

```text
> personal-info-system@1.0.0 test
> node tests/benchmark.js

=== Personal Information System Evaluation & Benchmark ===
[PASS] schema.sql constraints verified (PK, UNIQUE NOT NULL email, TIMESTAMP).
[PASS] Unconfigured DATABASE_URL guardrail returns HTTP 500.
[PASS] All 9 API CRUD, validation, conflict (409), and method guard assertions passed (mocked pg.Client).
[BENCH] HTTP API (200 requests, POST+GET with in-memory pg mock): total=2379.22 ms, p50=11.561 ms, p95=19.237 ms, throughput=84.1 req/s
```

## One-Command Setup

Install dependencies and run the full test + benchmark suite:

```bash
npm install && npm test
```

Run locally with your PostgreSQL/Supabase `DATABASE_URL`:

```bash
DATABASE_URL="postgresql://..." npm start
```
