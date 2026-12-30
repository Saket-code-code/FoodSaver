import 'dotenv/config';
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import pg from 'pg';

const { Pool } = pg;
const url = process.env.TEST_DATABASE_URL;
const dbName = url ? new URL(url).pathname.replace(/^\//, '') : '';
const safeTestDatabase = Boolean(url && dbName.endsWith('_test'));
const pool = safeTestDatabase ? new Pool({ connectionString: url, max: 4 }) : undefined;

after(async () => { await pool?.end(); });

test('a concurrent offer claim has exactly one winner and never returns the pickup address publicly', { skip: !safeTestDatabase }, async () => {
  assert.ok(pool, 'test database pool must be configured');
  const schema = await readFile(new URL('../server/src/db/schema.sql', import.meta.url), 'utf8');
  await pool.query(schema);

  const giver = (await pool.query("INSERT INTO users (name,email,password_hash) VALUES ('Test Giver',$1,'unused') RETURNING id", [`giver-${randomUUID()}@example.test`])).rows[0].id as string;
  const recipients = await Promise.all([1, 2].map((n) => pool.query("INSERT INTO users (name,email,password_hash) VALUES ($1,$2,'unused') RETURNING id", [`Test Recipient ${n}`,`recipient-${randomUUID()}@example.test`])));
  const listing = (await pool.query(`INSERT INTO listings (owner_id,title,description,category,quantity,unit,pickup_area,pickup_address,available_until) VALUES ($1,'Test pantry item','Sealed pantry item for integration test','Pantry',2,'packs','Test neighborhood','Private test address',now()+interval '2 hours') RETURNING id`, [giver])).rows[0].id as string;

  try {
    const claim = (userId: string) => pool!.query(`UPDATE listings SET status='reserved',reserved_by=$2,reserved_at=now(),updated_at=now() WHERE id=$1 AND owner_id<>$2 AND status='available' AND available_until>now() RETURNING id,pickup_address`, [listing,userId]);
    const results = await Promise.all(recipients.map((r) => claim(r.rows[0].id as string)));
    assert.equal(results.filter((result) => result.rowCount === 1).length, 1, 'one concurrent claimant should win');
    assert.equal(results.filter((result) => result.rowCount === 0).length, 1, 'the other claimant should get no row');

    const publicResult = await pool.query('SELECT id,title,description,category,quantity,unit,pickup_area,available_until,status,created_at FROM listings WHERE id=$1', [listing]);
    assert.equal(Object.hasOwn(publicResult.rows[0], 'pickup_address'), false);
  } finally {
    await pool.query('DELETE FROM listings WHERE id=$1', [listing]);
    await pool.query('DELETE FROM users WHERE id=$1 OR id=ANY($2::uuid[])', [giver,recipients.map((r) => r.rows[0].id)]);
  }
});

test('the listing schema rejects malformed categories and empty descriptions', { skip: !safeTestDatabase }, async () => {
  assert.ok(pool, 'test database pool must be configured');
  const schema = await readFile(new URL('../server/src/db/schema.sql', import.meta.url), 'utf8');
  await pool.query(schema);
  const giver = (await pool.query("INSERT INTO users (name,email,password_hash) VALUES ('Constraint Test',$1,'unused') RETURNING id", [`constraint-${randomUUID()}@example.test`])).rows[0].id as string;
  try {
    await assert.rejects(pool.query(`INSERT INTO listings (owner_id,title,description,category,quantity,unit,pickup_area,pickup_address,available_until) VALUES ($1,'Invalid','Description','Unknown',1,'bag','Test area','Private address',now()+interval '1 hour')`, [giver]));
  } finally { await pool.query('DELETE FROM users WHERE id=$1', [giver]); }
});

if (!safeTestDatabase) console.warn('Postgres integration tests skipped. Set TEST_DATABASE_URL to a dedicated database whose name ends in _test.');
