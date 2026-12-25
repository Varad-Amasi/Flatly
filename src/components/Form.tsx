import { useRef, useState, type ReactNode } from "react";
import { VenomButton } from "./effects/VenomButton";
export function Form({
  submit,
  children,
  label,
  variant = "primary",
}: {
  submit: (f: FormData) => Promise<void>;
  children?: ReactNode;
  label: string;
  variant?: "primary" | "secondary" | "danger";
}) {
  const [message, error] = useState("");
  const [busy, set] = useState(false);
  const lock = useRef(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (lock.current) return;
        lock.current = true;
        set(true);
        error("");
        try {
          await submit(new FormData(e.currentTarget));
        } catch (err) {
          error(
            err instanceof Error ? err.message : "Request failed. Try again.",
          );
        } finally {
          lock.current = false;
          set(false);
        }
      }}
    >
      {children}
      {message && <p role="alert">{message}</p>}
      {label === "Create your space" ? (
        <VenomButton label={busy ? "Working…" : label} disabled={busy} />
      ) : (
        <button className={variant} disabled={busy}>
          {busy ? "Working…" : label}
        </button>
      )}
    </form>
  );
}
export const field = (data: FormData, key: string) =>
  String(data.get(key) ?? "").trim();
