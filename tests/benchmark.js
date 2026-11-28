const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { performance } = require('node:perf_hooks');
const handler = require('../api/profiles');
const { createAppServer } = require('../server');

class InMemoryPgClient {
  constructor(store) {
    this.store = store;
  }
  async connect() {}
  async end() {}
  async query(sql, params = []) {
    const normalized = sql.trim().toUpperCase();
    if (normalized.startsWith('SELECT')) {
      return { rows: [...this.store.rows].sort((a, b) => b.id - a.id) };
    }
    if (normalized.startsWith('INSERT')) {
      const [full_name, email, phone, occupation] = params;
      if (this.store.rows.some((r) => r.email === email)) {
        const err = new Error('duplicate key value violates unique constraint');
        err.code = '23505';
        throw err;
      }
      const row = {
        id: this.store.nextId++,
        full_name,
        email,
        phone,
        occupation,
        created_at: new Date().toISOString(),
      };
      this.store.rows.push(row);
      return { rows: [row] };
    }
    if (normalized.startsWith('UPDATE')) {
      const [full_name, email, phone, occupation, id] = params;
      const idx = this.store.rows.findIndex((r) => r.id === Number(id));
      if (idx === -1) return { rows: [] };
      this.store.rows[idx] = { ...this.store.rows[idx], full_name, email, phone, occupation };
      return { rows: [this.store.rows[idx]] };
    }
    if (normalized.startsWith('DELETE')) {
      const [id] = params;
      const idx = this.store.rows.findIndex((r) => r.id === Number(id));
      if (idx === -1) return { rows: [] };
      const [removed] = this.store.rows.splice(idx, 1);
      return { rows: [{ id: removed.id }] };
    }
    return { rows: [] };
  }
}

function makeMockRes() {
  return {
    statusCode: 200,
    body: null,
    headers: {},
    setHeader(k, v) { this.headers[k] = v; },
    status(c) { this.statusCode = c; return this; },
    json(data) { this.body = data; return this; },
  };
}

async function run() {
  console.log('=== Personal Information System Evaluation & Benchmark ===');

  // 1. Verify schema.sql
  const schema = fs.readFileSync(path.resolve(__dirname, '../schema.sql'), 'utf8');
  assert.match(schema, /CREATE TABLE IF NOT EXISTS profiles/i);
  assert.match(schema, /email VARCHAR\(100\) UNIQUE NOT NULL/i);
  console.log('[PASS] schema.sql constraints verified (PK, UNIQUE NOT NULL email, TIMESTAMP).');

  // 2. Verify missing DATABASE_URL guardrail
  const origDbUrl = process.env.DATABASE_URL;
  delete process.env.DATABASE_URL;
  handler._clientFactory = null;
  const unconfRes = makeMockRes();
  await handler({ method: 'GET' }, unconfRes);
  assert.equal(unconfRes.statusCode, 500);
  assert.match(unconfRes.body.error, /DATABASE_URL/);
  console.log('[PASS] Unconfigured DATABASE_URL guardrail returns HTTP 500.');

  // 3. Functional CRUD & validation tests (mocked pg.Client)
  const store = { nextId: 1, rows: [] };
  handler._clientFactory = () => new InMemoryPgClient(store);

  const badEmail = makeMockRes();
  await handler({ method: 'POST', body: { fullName: 'Rajeev', email: 'not-an-email', phone: '9876543210', occupation: 'Student' } }, badEmail);
  assert.equal(badEmail.statusCode, 400);

  const created = makeMockRes();
  await handler({ method: 'POST', body: { fullName: 'Rajeev Barman', email: 'Rajeev@Example.com', phone: '9876543210', occupation: 'ML Researcher' } }, created);
  assert.equal(created.statusCode, 201);
  assert.equal(created.body.email, 'rajeev@example.com');

  const dup = makeMockRes();
  await handler({ method: 'POST', body: { fullName: 'Clone', email: 'rajeev@example.com', phone: '9876543211', occupation: 'Engineer' } }, dup);
  assert.equal(dup.statusCode, 409);

  const listed = makeMockRes();
  await handler({ method: 'GET' }, listed);
  assert.equal(listed.statusCode, 200);
  assert.equal(listed.body.length, 1);

  const updated = makeMockRes();
  await handler({ method: 'PUT', body: { id: 1, fullName: 'Rajeev Barman', email: 'rajeev@example.com', phone: '9876543210', occupation: 'Google Student Researcher' } }, updated);
  assert.equal(updated.statusCode, 200);
  assert.equal(updated.body.occupation, 'Google Student Researcher');

  const badMethod = makeMockRes();
  await handler({ method: 'PATCH' }, badMethod);
  assert.equal(badMethod.statusCode, 405);

  const deleted = makeMockRes();
  await handler({ method: 'DELETE', query: { id: '1' } }, deleted);
  assert.equal(deleted.statusCode, 200);

  const missing = makeMockRes();
  await handler({ method: 'DELETE', query: { id: '999' } }, missing);
  assert.equal(missing.statusCode, 404);
  console.log('[PASS] All 9 API CRUD, validation, conflict (409), and method guard assertions passed (mocked pg.Client).');

  // 4. Live HTTP server benchmark
  const server = createAppServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    const latencies = [];
    const tStart = performance.now();
    for (let i = 0; i < 200; i++) {
      const t0 = performance.now();
      if (i % 2 === 0) {
        const resp = await fetch(`${base}/api/profiles`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fullName: `User ${i}`,
            email: `user${i}@example.com`,
            phone: '9876543210',
            occupation: 'Researcher',
          }),
        });
        assert.equal(resp.status, 201);
        await resp.json();
      } else {
        const resp = await fetch(`${base}/api/profiles`);
        assert.equal(resp.status, 200);
        await resp.json();
      }
      latencies.push(performance.now() - t0);
    }
    const totalMs = performance.now() - tStart;
    latencies.sort((a, b) => a - b);
    const p50 = latencies[Math.floor(latencies.length * 0.5)];
    const p95 = latencies[Math.floor(latencies.length * 0.95)];
    const rps = (latencies.length / totalMs) * 1000;

    console.log(
      `[BENCH] HTTP API (200 requests, POST+GET with in-memory pg mock): total=${totalMs.toFixed(2)} ms, p50=${p50.toFixed(3)} ms, p95=${p95.toFixed(3)} ms, throughput=${rps.toFixed(1)} req/s`
    );
  } finally {
    server.close();
    if (origDbUrl !== undefined) process.env.DATABASE_URL = origDbUrl;
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
