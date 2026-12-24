import { Coffee, House, KeyRound, Sprout } from "lucide-react";
import { presetAvatar } from "../lib/profile";

const icons = { chai: Coffee, plant: Sprout, keys: KeyRound, home: House };

export function MemberAvatar({
  name,
  avatar,
  tone = 0,
  compact = false,
}: {
  name: string;
  avatar?: string | null;
  tone?: number;
  compact?: boolean;
}) {
  const preset = presetAvatar(avatar);
  const Icon = preset && icons[preset];
  return (
    <span className={`avatar tone-${tone % 4}${compact ? " avatar-compact" : ""}`} data-avatar={preset ?? "initials"} aria-hidden="true">
      {Icon ? <Icon /> : Array.from(name.trim())[0]?.toLocaleUpperCase() || "?"}
    </span>
  );
}

export function RosterAvatar({
  people,
  id,
  compact,
}: {
  people: ReadonlyArray<{ user_id: string; name: string; avatar?: string | null }>;
  id: string | null;
  compact?: boolean;
}) {
  const index = people.findIndex((person) => person.user_id === id);
  const person = people[index];
  return <MemberAvatar name={person?.name ?? "Unassigned"} avatar={person?.avatar}
    tone={Math.max(0, index)} compact={compact} />;
}
