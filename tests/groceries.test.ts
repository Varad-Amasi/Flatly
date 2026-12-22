import { expect, it } from "vitest";
import { matching } from "../src/features/Groceries";
it("only warns about other open items", () => {
  const milk = { name: "Milk", done: false, id: "a" };
  expect(matching([milk], "  MILK ")).toBe(milk);
  expect(matching([milk], "milk", "a")).toBeUndefined();
  expect(matching([{ ...milk, done: true }], "milk")).toBeUndefined();
});
