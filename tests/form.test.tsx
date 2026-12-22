// @vitest-environment jsdom
import { it, expect, vi } from "vitest";
import { render, fireEvent, screen } from "@testing-library/react";
import { Form, field } from "../src/components/Form";
it("keeps the user input when a save fails and allows correction", async () => {
  const submit = vi.fn(async (f: FormData) => {
    if (field(f, "name") === "Milk") throw Error("Already on the list");
  });
  render(
    <Form label="Add item" submit={submit}>
      <label>
        Item
        <input name="name" defaultValue=" Milk " />
      </label>
    </Form>,
  );
  fireEvent.click(screen.getByRole("button"));
  expect((await screen.findByRole("alert")).textContent).toBe(
    "Already on the list",
  );
  const input = screen.getByLabelText<HTMLInputElement>("Item");
  expect(input.value).toBe(" Milk ");
  fireEvent.change(input, { target: { value: "Bread" } });
  fireEvent.click(screen.getByRole("button"));
  await screen.findByText("Add item");
  expect(screen.queryByRole("alert")).toBeNull();
  expect(submit).toHaveBeenCalledTimes(2);
});
