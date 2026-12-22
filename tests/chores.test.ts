import { expect, it } from "vitest";
import { group } from "../src/features/Chores";
import { localDay } from "../src/lib/house";
it("uses household midnight and keeps the original due date on reopen", () => {
  const today = localDay("Asia/Kolkata", new Date("2026-12-21T18:30:00Z"));
  expect(today).toBe("2026-12-22");
  const c = { done: false, due_date: "2026-12-21" };
  expect(group(c, today)).toBe("Overdue");
  expect(group({ ...c, done: true }, today)).toBe("Completed");
  expect(group(c, today)).toBe("Overdue");
  expect(group({ ...c, due_date: today }, today)).toBe("Today");
  expect(group({ ...c, due_date: "2026-12-23" }, today)).toBe("Upcoming");
});
