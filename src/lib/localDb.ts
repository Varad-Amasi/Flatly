import { balances } from "./money";
import { presetAvatar } from "./profile";
import type { LocalDb, RpcResponse, Session, Tables } from "./types";

const DB_URL = "/__flatly_db";
const STORAGE_KEY = "flatly:json-db";
const SESSION_KEY = "flatly:session";
const SYNC_CHANNEL = "flatly-sync";
const DEMO_PASS_SALT = "flatly-demo-salt-v1";

const DEFAULT_TZ = "Asia/Kolkata";

const authListeners = new Set<(event: string, session: Session) => void>();
const syncChannel =
  typeof BroadcastChannel !== "undefined"
    ? new BroadcastChannel(SYNC_CHANNEL)
    : null;

function todayISO() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: DEFAULT_TZ }).format(
    new Date(),
  );
}

function addDaysISO(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return new Intl.DateTimeFormat("sv-SE", { timeZone: DEFAULT_TZ }).format(d);
}

function bytesToHex(buf: ArrayBuffer | Uint8Array) {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

async function hashText(text: string) {
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const digest = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(text),
    );
    return bytesToHex(digest);
  }
  // Fallback deterministic hash only for restricted non-secure environments
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(64, "0");
}

function randomHex(bytes = 32) {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return bytesToHex(arr);
}

async function createSeedDb(): Promise<LocalDb> {
  const now = new Date().toISOString();
  const today = todayISO();
  const demoHash = await hashText(DEMO_PASS_SALT + ":flatly123");

  const users = [
    { id: "u-ved", name: "Ved", email: "ved@flatly.local", role: "owner" },
    { id: "u-varad", name: "Varad", email: "varad@flatly.local", role: "member" },
    { id: "u-dev", name: "Dev", email: "dev@flatly.local", role: "member" },
    { id: "u-tanvi", name: "Tanvi", email: "tanvi@flatly.local", role: "member" },
  ];
  const spaceId = "space-flat-302";

  return {
    version: 1,
    users: users.map((u) => ({
      id: u.id,
      email: u.email,
      password_salt: DEMO_PASS_SALT,
      password_hash: demoHash,
      created_at: now,
    })),
    profiles: users.map((u) => ({
      id: u.id,
      display_name: u.name,
      avatar: null,
      created_at: now,
    })),
    spaces: [
      {
        id: spaceId,
        name: "Flat 302",
        creator: "u-ved",
        timezone: DEFAULT_TZ,
        created_at: now,
      },
    ],
    memberships: users.map((u, i) => ({
      id: "m-" + u.id,
      space_id: spaceId,
      user_id: u.id,
      role: u.role,
      joined_at: new Date(Date.now() - (4 - i) * 60_000).toISOString(),
      created_at: now,
    })),
    expenses: [
      {
        id: "exp-groceries",
        space_id: spaceId,
        description: "Monthly groceries",
        amount_paise: 120000,
        payer: "u-ved",
        split_mode: "equal",
        incurred: today,
        request_id: "seed-exp-1",
        created_by: "u-ved",
        created_at: new Date(Date.now() - 3 * 3600_000).toISOString(),
      },
      {
        id: "exp-wifi",
        space_id: spaceId,
        description: "Wi-Fi bill",
        amount_paise: 100000,
        payer: "u-varad",
        split_mode: "equal",
        incurred: addDaysISO(-2),
        request_id: "seed-exp-2",
        created_by: "u-varad",
        created_at: new Date(Date.now() - 48 * 3600_000).toISOString(),
      },
    ],
    expense_shares: [
      ...users.map((u) => ({
        id: "sh-1-" + u.id,
        space_id: spaceId,
        expense_id: "exp-groceries",
        member: u.id,
        share_paise: 30000,
        created_at: now,
      })),
      ...users.map((u) => ({
        id: "sh-2-" + u.id,
        space_id: spaceId,
        expense_id: "exp-wifi",
        member: u.id,
        share_paise: 25000,
        created_at: now,
      })),
    ],
    settlements: [],
    chores: [
      {
        id: "ch-1",
        space_id: spaceId,
        title: "Clean kitchen",
        assignee: "u-ved",
        due_date: today,
        done: false,
        completed_by: null,
        completed_at: null,
        created_by: "u-ved",
        created_at: now,
        version: 1,
      },
      {
        id: "ch-2",
        space_id: spaceId,
        title: "Take out trash",
        assignee: "u-varad",
        due_date: today,
        done: false,
        completed_by: null,
        completed_at: null,
        created_by: "u-ved",
        created_at: now,
        version: 1,
      },
      {
        id: "ch-3",
        space_id: spaceId,
        title: "Refill water filter",
        assignee: "u-tanvi",
        due_date: addDaysISO(1),
        done: false,
        completed_by: null,
        completed_at: null,
        created_by: "u-ved",
        created_at: now,
        version: 1,
      },
    ],
    grocery_items: [
      {
        id: "gr-1",
        space_id: spaceId,
        name: "Milk",
        quantity: "1 L",
        assignee: "u-ved",
        done: false,
        purchased_by: null,
        purchased_at: null,
        created_by: "u-ved",
        created_at: now,
        version: 1,
      },
      {
        id: "gr-2",
        space_id: spaceId,
        name: "Eggs",
        quantity: "12 pcs",
        assignee: "u-dev",
        done: false,
        purchased_by: null,
        purchased_at: null,
        created_by: "u-varad",
        created_at: now,
        version: 1,
      },
      {
        id: "gr-3",
        space_id: spaceId,
        name: "Maggi",
        quantity: "4 pack",
        assignee: null,
        done: false,
        purchased_by: null,
        purchased_at: null,
        created_by: "u-tanvi",
        created_at: now,
        version: 1,
      },
    ],
    invitations: [],
  };
}

let memoryDb: LocalDb | null = null;
let serverAvailable: boolean | null = null;

function isValidDb(x: unknown): x is LocalDb {
  return (
    !!x &&
    typeof x === "object" &&
    Array.isArray((x as LocalDb).users) &&
    Array.isArray((x as LocalDb).spaces)
  );
}

async function readDb(force = false): Promise<LocalDb> {
  if (memoryDb && !force) return memoryDb;

  if (typeof fetch !== "undefined" && serverAvailable !== false) {
    try {
      const res = await fetch(DB_URL, { cache: "no-store" });
      if (res.ok) {
        serverAvailable = true;
        const text = await res.text();
        if (text.trim()) {
          const parsed = JSON.parse(text);
          if (isValidDb(parsed)) {
            memoryDb = parsed;
            return parsed;
          }
        }
        const seeded = await createSeedDb();
        await writeDb(seeded);
        return seeded;
      }
      if (res.status === 404) {
        serverAvailable = false;
      }
    } catch {
      serverAvailable = false;
    }
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (isValidDb(parsed)) {
        memoryDb = parsed;
        return parsed;
      }
    }
  } catch {
    // ignore corrupt localStorage
  }

  const seeded = await createSeedDb();
  await writeDb(seeded);
  return seeded;
}

async function writeDb(next: LocalDb) {
  memoryDb = next;
  let wroteFile = false;

  if (typeof fetch !== "undefined" && serverAvailable !== false) {
    try {
      const res = await fetch(DB_URL, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next, null, 2),
      });
      if (res.ok) {
        serverAvailable = true;
        wroteFile = true;
      } else if (res.status === 404) {
        serverAvailable = false;
      }
    } catch {
      serverAvailable = false;
    }
  }

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    if (!wroteFile) throw Error("Could not save data locally");
  }

  syncChannel?.postMessage({ type: "db-updated", at: Date.now() });
}

function getSessionSync(): Session {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.id && parsed?.email) return { user: parsed };
  } catch {
    // ignore
  }
  return null;
}

function setSession(session: Session) {
  if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session.user));
  else localStorage.removeItem(SESSION_KEY);
  for (const fn of authListeners)
    fn(session ? "SIGNED_IN" : "SIGNED_OUT", session);
}

function requireUser() {
  const session = getSessionSync();
  if (!session) throw Error("Sign in first");
  return session.user;
}

function requireMember(data: LocalDb, spaceId: string, uid: string) {
  const m = data.memberships.find(
    (x) => x.space_id === spaceId && x.user_id === uid,
  );
  if (!m) throw Error("Space unavailable");
  return m;
}

function ok<T>(data: T): RpcResponse<T> {
  return { data, error: null };
}

function fail<T>(err: unknown): RpcResponse<T> {
  return {
    data: null,
    error: { message: err instanceof Error ? err.message : String(err) },
  };
}

export const auth = {
  onAuthStateChange(cb: (event: string, session: Session) => void) {
    authListeners.add(cb);
    const initial = getSessionSync();
    queueMicrotask(() => cb("INITIAL_SESSION", initial));
    const onStorage = (e: StorageEvent) => {
      if (e.key === SESSION_KEY) cb("TOKEN_REFRESHED", getSessionSync());
    };
    window.addEventListener("storage", onStorage);
    return {
      data: {
        subscription: {
          unsubscribe() {
            authListeners.delete(cb);
            window.removeEventListener("storage", onStorage);
          },
        },
      },
    };
  },

  async signUp({
    email,
    password,
    options,
  }: {
    email: string;
    password: string;
    options?: { data?: { name?: string; avatar?: string | null } };
  }): Promise<RpcResponse<{ session: NonNullable<Session>; user: NonNullable<Session>["user"] }>> {
    try {
      const normalized = email.trim().toLowerCase();
      if (!normalized || !normalized.includes("@"))
        throw Error("Enter a valid email address");
      if (password.length < 6) throw Error("Use at least six characters");
      const name = (options?.data?.name || "").trim();
      if (!name) throw Error("Enter your name");

      const data = await readDb(true);
      if (data.users.some((u) => u.email === normalized))
        throw Error("An account with this email already exists");

      const id = "u-" + crypto.randomUUID().slice(0, 8);
      const salt = randomHex(12);
      const hash = await hashText(salt + ":" + password);
      const now = new Date().toISOString();

      data.users.push({
        id,
        email: normalized,
        password_salt: salt,
        password_hash: hash,
        created_at: now,
      });
      data.profiles.push({
        id,
        display_name: name,
        avatar: presetAvatar(options?.data?.avatar),
        created_at: now,
      });
      await writeDb(data);

      const session: Session = { user: { id, email: normalized } };
      setSession(session);
      return ok({ session, user: session.user });
    } catch (e) {
      return fail(e);
    }
  },

  async signInWithPassword({
    email,
    password,
  }: {
    email: string;
    password: string;
  }) {
    try {
      const normalized = email.trim().toLowerCase();
      const data = await readDb(true);
      const user = data.users.find((u) => u.email === normalized);
      if (!user) throw Error("Invalid email or password");
      const hash = await hashText(user.password_salt + ":" + password);
      if (hash !== user.password_hash)
        throw Error("Invalid email or password");
      const session: Session = { user: { id: user.id, email: user.email } };
      setSession(session);
      return { data: { session, user: session.user }, error: null };
    } catch (e) {
      return {
        data: { session: null, user: null },
        error: e instanceof Error ? e : Error(String(e)),
      };
    }
  },

  async signOut() {
    setSession(null);
    return { error: null };
  },
};

export async function listSpaces(): Promise<Tables["spaces"][]> {
  const user = requireUser();
  const data = await readDb(true);
  const ids = new Set(
    data.memberships.filter((m) => m.user_id === user.id).map((m) => m.space_id),
  );
  return data.spaces
    .filter((s) => ids.has(s.id))
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
}

export async function listRoster(spaceId: string) {
  const user = requireUser();
  const data = await readDb(true);
  requireMember(data, spaceId, user.id);
  return data.memberships
    .filter((m) => m.space_id === spaceId)
    .sort((a, b) => a.joined_at.localeCompare(b.joined_at))
    .map((membership) => {
      const profile = data.profiles.find((person) => person.id === membership.user_id);
      return {
        ...membership,
        name: profile?.display_name || "Flatmate",
        avatar: presetAvatar(profile?.avatar),
      };
    });
}

export async function listItems<K extends "chores" | "grocery_items">(
  table: K,
  spaceId: string,
): Promise<Tables[K][]> {
  const user = requireUser();
  const data = await readDb(true);
  requireMember(data, spaceId, user.id);
  return (data[table] as Tables[K][])
    .filter((r) => r.space_id === spaceId)
    .sort(
      (a, b) =>
        b.created_at.localeCompare(a.created_at) || a.id.localeCompare(b.id),
    );
}

export async function getLedger(spaceId: string) {
  const user = requireUser();
  const data = await readDb(true);
  requireMember(data, spaceId, user.id);
  return {
    expenses: data.expenses
      .filter((e) => e.space_id === spaceId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at)),
    shares: data.expense_shares.filter((h) => h.space_id === spaceId),
    payments: data.settlements
      .filter((p) => p.space_id === spaceId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at)),
  };
}

export async function createSpace(label: string): Promise<RpcResponse<string>> {
  try {
    const user = requireUser();
    const name = label.trim();
    if (!name) throw Error("Enter a name");
    const data = await readDb(true);
    const id = "space-" + crypto.randomUUID().slice(0, 8);
    const now = new Date().toISOString();
    data.spaces.push({
      id,
      name,
      creator: user.id,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || DEFAULT_TZ,
      created_at: now,
    });
    data.memberships.push({
      id: "m-" + crypto.randomUUID().slice(0, 8),
      space_id: id,
      user_id: user.id,
      role: "owner",
      joined_at: now,
      created_at: now,
    });
    await writeDb(data);
    return ok(id);
  } catch (e) {
    return fail(e);
  }
}

export async function issueInvite(spaceId: string): Promise<RpcResponse<string>> {
  try {
    const user = requireUser();
    const data = await readDb(true);
    const m = requireMember(data, spaceId, user.id);
    if (m.role !== "owner") throw Error("Only the space owner can invite");
    const code = randomHex(32);
    const digest = await hashText(code);
    const now = new Date();
    data.invitations.push({
      id: "inv-" + crypto.randomUUID().slice(0, 8),
      space_id: spaceId,
      digest,
      expires_at: new Date(now.getTime() + 48 * 3600_000).toISOString(),
      redeemed_at: null,
      revoked_at: null,
      created_at: now.toISOString(),
    });
    await writeDb(data);
    return ok(code);
  } catch (e) {
    return fail(e);
  }
}

export async function revokeInvites(spaceId: string): Promise<RpcResponse<true>> {
  try {
    const user = requireUser();
    const data = await readDb(true);
    const m = requireMember(data, spaceId, user.id);
    if (m.role !== "owner") throw Error("Only the space owner can revoke invites");
    const now = new Date().toISOString();
    for (const inv of data.invitations) {
      if (inv.space_id === spaceId && !inv.redeemed_at && !inv.revoked_at) {
        inv.revoked_at = now;
      }
    }
    await writeDb(data);
    return ok(true);
  } catch (e) {
    return fail(e);
  }
}

export async function joinSpace(code: string): Promise<RpcResponse<string>> {
  try {
    const user = requireUser();
    const data = await readDb(true);
    const digest = await hashText(code.trim());
    const now = new Date();
    const inv = data.invitations.find(
      (i) =>
        i.digest === digest &&
        !i.redeemed_at &&
        !i.revoked_at &&
        new Date(i.expires_at) > now,
    );
    if (!inv)
      throw Error("Invalid or expired invitation. Ask your flatmate for a new link.");
    inv.redeemed_at = now.toISOString();
    if (
      !data.memberships.some(
        (m) => m.space_id === inv.space_id && m.user_id === user.id,
      )
    ) {
      data.memberships.push({
        id: "m-" + crypto.randomUUID().slice(0, 8),
        space_id: inv.space_id,
        user_id: user.id,
        role: "member",
        joined_at: now.toISOString(),
        created_at: now.toISOString(),
      });
    }
    await writeDb(data);
    return ok(inv.space_id);
  } catch (e) {
    return fail(e);
  }
}

export async function postExpense(args: {
  s: string;
  req: string;
  label: string;
  total: number;
  mode: string;
  day: string;
  paid_by: string;
  parts: { person: string; paise: number }[];
}): Promise<RpcResponse<string>> {
  try {
    const user = requireUser();
    const data = await readDb(true);
    requireMember(data, args.s, user.id);
    const existing = data.expenses.find(
      (e) => e.space_id === args.s && e.request_id === args.req,
    );
    if (existing) return ok(existing.id);

    const sum = args.parts.reduce((n, p) => n + p.paise, 0);
    if (sum !== args.total) throw Error("Shares must add up to the total");
    const id = "exp-" + crypto.randomUUID().slice(0, 8);
    const now = new Date().toISOString();
    data.expenses.push({
      id,
      space_id: args.s,
      description: args.label,
      amount_paise: args.total,
      payer: args.paid_by,
      split_mode: args.mode,
      incurred: args.day,
      request_id: args.req,
      created_by: user.id,
      created_at: now,
    });
    for (const part of args.parts) {
      data.expense_shares.push({
        id: "sh-" + crypto.randomUUID().slice(0, 8),
        space_id: args.s,
        expense_id: id,
        member: part.person,
        share_paise: part.paise,
        created_at: now,
      });
    }
    await writeDb(data);
    return ok(id);
  } catch (e) {
    return fail(e);
  }
}

export async function recordPayment(args: {
  s: string;
  req: string;
  payee: string;
  total: number;
}): Promise<RpcResponse<string>> {
  try {
    const user = requireUser();
    const data = await readDb(true);
    requireMember(data, args.s, user.id);
    const existing = data.settlements.find(
      (p) => p.space_id === args.s && p.request_id === args.req,
    );
    if (existing) return ok(existing.id);
    if (args.total <= 0) throw Error("Enter an amount above zero");
    const spaceExpenses = data.expenses.filter((e) => e.space_id === args.s);
    const spaceShares = data.expense_shares.filter((h) => h.space_id === args.s);
    const spacePayments = data.settlements.filter((p) => p.space_id === args.s);
    const { pairs } = balances(
      user.id,
      spaceExpenses,
      spaceShares,
      spacePayments,
    );
    const outstanding = pairs[args.payee] || 0;
    if (args.total > outstanding)
      throw Error("Payment exceeds outstanding debt");

    const id = "pay-" + crypto.randomUUID().slice(0, 8);
    data.settlements.push({
      id,
      space_id: args.s,
      sender: user.id,
      recipient: args.payee,
      amount_paise: args.total,
      request_id: args.req,
      created_by: user.id,
      created_at: new Date().toISOString(),
    });
    await writeDb(data);
    return ok(id);
  } catch (e) {
    return fail(e);
  }
}

export async function insertChore(args: {
  space_id: string;
  title: string;
  due_date: string;
  assignee: string;
}): Promise<RpcResponse<Tables["chores"]>> {
  try {
    const user = requireUser();
    const data = await readDb(true);
    requireMember(data, args.space_id, user.id);
    const row: Tables["chores"] = {
      id: "ch-" + crypto.randomUUID().slice(0, 8),
      space_id: args.space_id,
      title: args.title,
      due_date: args.due_date,
      assignee: args.assignee,
      done: false,
      completed_by: null,
      completed_at: null,
      created_by: user.id,
      created_at: new Date().toISOString(),
      version: 1,
    };
    data.chores.push(row);
    await writeDb(data);
    return ok(row);
  } catch (e) {
    return fail(e);
  }
}

export async function updateChore(
  spaceId: string,
  id: string,
  version: number,
  patch: Partial<Tables["chores"]>,
): Promise<RpcResponse<Tables["chores"] | null>> {
  try {
    const user = requireUser();
    const data = await readDb(true);
    requireMember(data, spaceId, user.id);
    const item = data.chores.find((c) => c.space_id === spaceId && c.id === id);
    if (!item || item.version !== version) return ok(null);
    Object.assign(item, patch);
    if (patch.done !== undefined) {
      item.completed_by = patch.done ? user.id : null;
      item.completed_at = patch.done ? new Date().toISOString() : null;
    }
    item.version += 1;
    await writeDb(data);
    return ok({ ...item });
  } catch (e) {
    return fail(e);
  }
}

export async function insertGrocery(args: {
  space_id: string;
  name: string;
  quantity: string | null;
  assignee: string | null;
}): Promise<RpcResponse<Tables["grocery_items"]>> {
  try {
    const user = requireUser();
    const data = await readDb(true);
    requireMember(data, args.space_id, user.id);
    const row: Tables["grocery_items"] = {
      id: "gr-" + crypto.randomUUID().slice(0, 8),
      space_id: args.space_id,
      name: args.name,
      quantity: args.quantity,
      assignee: args.assignee,
      done: false,
      purchased_by: null,
      purchased_at: null,
      created_by: user.id,
      created_at: new Date().toISOString(),
      version: 1,
    };
    data.grocery_items.push(row);
    await writeDb(data);
    return ok(row);
  } catch (e) {
    return fail(e);
  }
}

export async function updateGrocery(
  spaceId: string,
  id: string,
  version: number,
  patch: Partial<Tables["grocery_items"]>,
): Promise<RpcResponse<Tables["grocery_items"] | null>> {
  try {
    const user = requireUser();
    const data = await readDb(true);
    requireMember(data, spaceId, user.id);
    const item = data.grocery_items.find(
      (g) => g.space_id === spaceId && g.id === id,
    );
    if (!item || item.version !== version) return ok(null);
    Object.assign(item, patch);
    if (patch.done !== undefined) {
      item.purchased_by = patch.done ? user.id : null;
      item.purchased_at = patch.done ? new Date().toISOString() : null;
    }
    item.version += 1;
    await writeDb(data);
    return ok({ ...item });
  } catch (e) {
    return fail(e);
  }
}

export function onSync(cb: () => void) {
  const onMsg = () => cb();
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) cb();
  };
  syncChannel?.addEventListener("message", onMsg);
  window.addEventListener("storage", onStorage);
  return () => {
    syncChannel?.removeEventListener("message", onMsg);
    window.removeEventListener("storage", onStorage);
  };
}
