// Run in a disposable directory with @electric-sql/pglite installed. No external connection.
import { PGlite } from '@electric-sql/pglite';
import assert from 'node:assert/strict';
const db = new PGlite();
await db.exec(`
CREATE TABLE transactions(user_id text, id text primary key, transaction_date timestamptz, category text, name text, description text);
INSERT INTO transactions SELECT CASE WHEN i%11=0 THEN 'b' ELSE 'a' END, md5(i::text),
  '2026-01-01 UTC'::timestamptz - (i%1825)*interval '1 day',
  CASE WHEN i%4=0 THEN 'Food' ELSE 'Other' END, CASE WHEN i%7=0 THEN 'Market' ELSE 'Cafe' END, null
  FROM generate_series(1,110000) i;
CREATE INDEX preview ON transactions(user_id, transaction_date DESC,id ASC);
ANALYZE transactions;
`);
const rows = async sql => (await db.query(sql)).rows;
const order = " ORDER BY transaction_date DESC,id DESC LIMIT 50 OFFSET ";
const base = " FROM transactions WHERE user_id='a'";
const search = " AND (lower(name) LIKE '%market%' OR lower(coalesce(description,'')) LIKE '%market%')";
for (const [filter,offset] of [['',0],['',90000],[" AND lower(category)='food'",20000],
  [search,10000],[search+" AND transaction_date >= '2025-12-01 UTC' AND transaction_date < '2026-01-01 UTC'",0]]) {
  for (const sql of ['SELECT *'+base+filter+order+offset,'SELECT count(*)'+base+filter]) {
    console.log(sql);
    for (const row of await rows('EXPLAIN (ANALYZE,BUFFERS) '+sql)) console.log(row['QUERY PLAN']);
  }
}
const ids = async offset => (await rows('SELECT id'+base+order+offset)).map(r=>r.id);
const first = await ids(0), before = await ids(50);
// Simulate an independent committed import between HTTP requests.
await db.exec("INSERT INTO transactions VALUES ('a','new','2026-02-01 UTC','Food','Market',null)");
const after = await ids(50);
assert.equal(after[0],first.at(-1));
assert(!after.includes(before.at(-1)));
assert.equal((await rows("SELECT count(*) AS n"+base))[0].n,100001);
console.log('Repeated boundary and displaced last row verified.');
await db.close();
