import { it, expect } from "vitest";
import { balances, divide, paise, rupees } from "../src/lib/money";
const ids = ["Ved", "Varad", "Tanvi", "Dev"];
const expenses = [{ id: "e", payer: "Ved" }];
const shares = divide(120000, ids).map((p) => ({
  expense_id: "e",
  member: p.person,
  share_paise: p.paise,
}));
const payments = [{ sender: "Varad", recipient: "Ved", amount_paise: 10000 }];
for (const count of [0, 1])
  it("four-way split with " + count + " payments", () => {
    const [ved, varad, ...rest] = ids.map((x) =>
      balances(x, expenses, shares, payments.slice(0, count)),
    );
    expect(ved.owed).toBe(count ? 80000 : 90000);
    expect(varad.owe).toBe(count ? 20000 : 30000);
    rest.forEach((m) => expect(m.owe).toBe(30000));
    expect([ved, varad, ...rest].reduce((n, m) => n + m.owe - m.owed, 0)).toBe(
      0,
    );
  });
it("allocates remainder in ID order", () =>
  expect(divide(10000, ["c", "a", "b"])).toEqual([
    { person: "a", paise: 3334 },
    { person: "b", paise: 3333 },
    { person: "c", paise: 3333 },
  ]));
it("rejects missing money", () =>
  expect(() => divide(50000, ["a", "b"], { a: "200", b: "250" })).toThrow(
    "₹50 still unallocated",
  ));
it("keeps pairs separate", () =>
  expect(
    balances(
      "a",
      [
        { payer: "b", id: "1" },
        { payer: "a", id: "2" },
      ],
      [
        { expense_id: "1", member: "a", share_paise: 45000 },
        { expense_id: "2", member: "c", share_paise: 120000 },
      ],
      [],
    ),
  ).toMatchObject({ owe: 45000, owed: 120000 }));
it("parses without rounding", () => {
  expect(rupees(paise("123456.78"))).toBe("₹1,23,456.78");
  for (const x of ["-1", "0", "1.001", "1e2", ""])
    expect(() => paise(x)).toThrow();
  for (const x of [[], ["a", "a"]]) expect(() => divide(100, x)).toThrow();
  expect(() => divide(100, ["a", "b"], { a: "-2", b: "3" })).toThrow();
  expect(() => divide(100, ["a", "b"], { a: "1" })).toThrow();
  expect(divide(100, ["a", "b"], { a: "0.01", b: "0.99" })).toEqual([
    { person: "a", paise: 1 },
    { person: "b", paise: 99 },
  ]);
});
it("nets only opposite entries for the same pair and conserves balances after every operation", () => {
  const users = ["a", "b", "c"];
  const bills = [
    { payer: "a", id: "1" },
    { payer: "b", id: "2" },
    { payer: "c", id: "3" },
  ];
  const parts = [
    { expense_id: "1", member: "b", share_paise: 300 },
    { expense_id: "2", member: "a", share_paise: 100 },
    { expense_id: "3", member: "a", share_paise: 1000 },
  ];
  for (let n = 1; n <= 4; n++) {
    const all = users.map((uid) =>
      balances(
        uid,
        bills.slice(0, n),
        parts.slice(0, n),
        n === 4 ? [{ sender: "b", recipient: "a", amount_paise: 100 }] : [],
      ),
    );
    expect(all.reduce((sum, x) => sum + x.owed - x.owe, 0)).toBe(0);
    expect(all[0].owed).toBe([300, 200, 200, 100][n - 1]);
    expect(all[0].owe).toBe(n >= 3 ? 1000 : 0);
  }
});
