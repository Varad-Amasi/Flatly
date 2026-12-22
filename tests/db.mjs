import pg from "pg";
import assert from "node:assert/strict";
const connectionString =
  process.env.FLATLY_TEST_DB || "postgres://postgres@127.0.0.1:55439/postgres";
if (!["127.0.0.1", "localhost"].includes(new URL(connectionString).hostname))
  throw Error("Local tests only");
const pool = new pg.Pool({ connectionString });
const id = () => crypto.randomUUID();
const [a, b, c, d] = [id(), id(), id(), id()];
const run = async (user, q, ...values) => {
  const db = await pool.connect();
  try {
    await db.query("begin");
    if (user !== null) {
      await db.query("set local role " + (user ? "authenticated" : "anon"));
      await db.query("select set_config('request.jwt.claim.sub',$1,true)", [
        user,
      ]);
    }
    const data = (await db.query(q, values)).rows;
    await db.query("commit");
    return data;
  } finally {
    await db.query("rollback");
    db.release();
  }
};
try {
  for (const u of [a, b, c, d])
    await run(
      null,
      "insert into auth.users(id,raw_user_meta_data) values($1,'{}')",
      u,
    );
  const [{ s }] = await run(a, "select create_space('Flat 302') s");
  const [{ code }] = await run(a, "select issue_invite($1) code", s);
  await run(b, "select join_space($1)", code);
  assert.equal((await run(b, "select * from profiles")).length, 2);
  assert.equal((await run(c, "select * from spaces where id=$1", s)).length, 0);
  for (const [user, q, ...args] of [
    ["", "select * from spaces"],
    ["", "select * from household_ledger($1)", s],
    ["", "select create_space('test')"],
    [c, "select issue_invite($1)", s],
    [b, "select issue_invite($1)", s],
    [a, "select * from invitations"],
    [a, "update memberships set role='owner'"],
    [a, "delete from expenses"],
    [
      b,
      "insert into chores(space_id,title,assignee,due_date) values($1,'test',$2,current_date)",
      s,
      c,
    ],
    [c, "insert into grocery_items(space_id,name) values($1,'milk')", s],
    [
      a,
      "insert into grocery_items(space_id,name,created_by) values($1,'milk',$2)",
      s,
      b,
    ],
    [b, "update chores set space_id=$1", s],
    [a, "update chores set completed_by=$1", b],
    [
      c,
      "select post_expense($1,$2,'bad',100,$3,'equal',current_date,$4)",
      s,
      id(),
      a,
      JSON.stringify([{ person: a }]),
    ],
  ])
    await assert.rejects(
      run(user, q, ...args),
      /permission denied|foreign key|row-level security|owners|unavailable/,
    );
  assert.equal(
    (await run(c, "select * from household_ledger($1)", s)).length,
    0,
  );
  console.log("Policy checks passed");
  await assert.rejects(run(c, "select join_space($1)", code), /already used/);
  const issue = async () =>
    (await run(a, "select issue_invite($1) code", s))[0].code;
  const expired = await issue();
  await run(
    null,
    "update invitations set expires_at=now()-interval '1 hour' where space_id=$1",
    s,
  );
  await assert.rejects(run(c, "select join_space($1)", expired), /expired/);
  const revoked = await issue();
  await run(a, "select revoke_invite($1)", s);
  await assert.rejects(run(c, "select join_space($1)", revoked), /revoked/);
  const independent = await issue();
  const race = await issue();
  const joins = await Promise.allSettled(
    [c, d].map((u) => run(u, "select join_space($1)", race)),
  );
  assert.equal(joins.filter((j) => j.status === "fulfilled").length, 1);
  assert.equal(
    (await run(a, "select * from memberships where space_id=$1", s)).length,
    3,
  );
  console.log("Concurrent, used, expired, revoked invitation checks passed");
  const outsider = joins[0].status === "fulfilled" ? d : c;
  await run(outsider, "select join_space($1)", independent);
  const post = (req, total, parts, mode = "equal") =>
    run(
      a,
      "select post_expense($1,$2,'Food',$3,$4,$5,current_date,$6) saved",
      s,
      req,
      total,
      a,
      mode,
      JSON.stringify(parts),
    );
  await assert.rejects(
    post(
      id(),
      100,
      [
        { person: a, paise: 101 },
        { person: b, paise: -1 },
      ],
      "custom",
    ),
    /Invalid share/,
  );
  await assert.rejects(post(id(), 100, []), /required/);
  await assert.rejects(
    run(b, "select record_payment($1,$2,$3,1)", s, id(), b),
    /Invalid repayment/,
  );
  const req = id();
  const two = [{ person: b }];
  const saved = await post(req, 20000, two);
  assert.deepEqual(await post(req, 20000, two), saved);
  await assert.rejects(post(req, 15000, two), /different details/);
  await assert.rejects(post(req, 20000, [{ person: c }]), /different details/);
  await assert.rejects(
    post(
      id(),
      50000,
      [
        { person: a, paise: 20000 },
        { person: b, paise: 25000 },
      ],
      "custom",
    ),
    /match/,
  );
  await assert.rejects(post(id(), 20000, [...two, ...two]), /unique/);
  assert.equal(
    (await run(a, "select * from expenses where space_id=$1", s)).length,
    1,
  );
  const pay = (key = id()) =>
    run(b, "select record_payment($1,$2,$3,20000)", s, key, a);
  const paid = await Promise.allSettled([pay(), pay()]);
  assert.equal(paid.filter((j) => j.status === "fulfilled").length, 1);
  assert.match(
    paid.find((j) => j.status === "rejected").reason.message,
    /exceeds/,
  );
  const [{ request_id }] = await run(
    b,
    "select request_id from settlements where space_id=$1",
    s,
  );
  await pay(request_id);
  await assert.rejects(
    run(b, "select record_payment($1,$2,$3,10000)", s, request_id, a),
    /different details/,
  );
  const [{ snapshot }] = await run(
    b,
    "select to_jsonb(l) snapshot from household_ledger($1) l",
    s,
  );
  assert.equal(snapshot.expenses.length, 1);
  assert.equal(snapshot.shares[0].expense_id, snapshot.expenses[0].id);
  assert.equal(snapshot.payments.length, 1);
  await post(
    id(),
    10000,
    [a, b, c].map((person) => ({ person })),
  );
  assert.deepEqual(
    (
      await run(
        a,
        "select share_paise from expense_shares where space_id=$1 and expense_id<>$2 order by member",
        s,
        saved[0].saved,
      )
    ).map((r) => Number(r.share_paise)),
    [3334, 3333, 3333],
  );
  console.log(
    "Transaction, rounding, retry and concurrent payment checks passed",
  );
  const [chore] = await run(
    a,
    "insert into chores(space_id,title,due_date,assignee) values($1,'Clean',current_date-1,$2) returning *",
    s,
    b,
  );
  const change = (done, version) =>
    run(
      b,
      "update chores set done=$1 where id=$2 and version=$3 returning *",
      done,
      chore.id,
      version,
    );
  const [finished] = await change(true, 1);
  assert.equal(finished.completed_by, b);
  assert.ok(finished.completed_at);
  assert.equal((await change(false, 1)).length, 0);
  const [reopened] = await change(false, 2);
  assert.deepEqual(reopened.due_date, chore.due_date);
  assert.equal(reopened.completed_by, null);
  console.log("Chore checks passed");
  const [milk] = await run(
    a,
    "insert into grocery_items(space_id,name,assignee) values($1,'Milk',$2) returning *",
    s,
    a,
  );
  const buy = (done, version) =>
    run(
      b,
      "update grocery_items set done=$1 where id=$2 and version=$3 returning *",
      done,
      milk.id,
      version,
    );
  const [bought] = await buy(true, 1);
  assert.equal(bought.purchased_by, b);
  assert.equal(bought.assignee, a);
  assert.ok(bought.purchased_at);
  assert.deepEqual(
    await run(a, "select * from grocery_items where id=$1", milk.id),
    [bought],
  );
  assert.equal((await buy(false, 2)).length, 1);
  assert.equal((await buy(false, 2)).length, 0);
  assert.equal(
    (await run(a, "select * from expenses where space_id=$1", s)).length,
    2,
  );
  console.log("Grocery checks passed");
} finally {
  for (const t of [
    "expense_shares",
    "expenses",
    "settlements",
    "chores",
    "grocery_items",
  ])
    await pool.query(
      "delete from " +
        t +
        " where space_id in (select id from spaces where creator=$1)",
      [a],
    );
  await pool.query(
    "delete from invitations where space_id in (select id from spaces where creator=$1)",
    [a],
  );
  await pool.query("delete from memberships where user_id=any($1)", [
    [a, b, c, d],
  ]);
  await pool.query("delete from spaces where creator=$1", [a]);
  await pool.query("delete from profiles where id=any($1)", [[a, b, c, d]]);
  await pool.query("delete from auth.users where id=any($1)", [[a, b, c, d]]);
  await pool.end();
}
