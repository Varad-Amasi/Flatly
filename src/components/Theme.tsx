import { Monitor, Sun, Moon } from "lucide-react";
import { useState } from "react";
export function Theme() {
  const [value, set] = useState(localStorage.getItem("theme") || "system");
  const Icon = value === "system" ? Monitor : value === "light" ? Sun : Moon;
  return (
    <label className="theme" title={"Theme · " + value}>
      <Icon />
      <select
        aria-label="Theme"
        value={value}
        onChange={(e) => {
          const mode = e.target.value;
          document.documentElement.dataset.theme = mode;
          localStorage.setItem("theme", mode);
          set(mode);
        }}
      >
        <option value="system">System</option>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </select>
    </label>
  );
}
