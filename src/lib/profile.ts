export const avatarPresets = [
  { id: "chai", label: "Chai cup" },
  { id: "plant", label: "Houseplant" },
  { id: "keys", label: "House key" },
  { id: "home", label: "Little house" },
] as const;

export function presetAvatar(value: unknown) {
  return avatarPresets.find(({ id }) => id === value)?.id ?? null;
}

export const firstTasks = [
  { id: "expenses", label: "Bills" },
  { id: "chores", label: "Chores" },
  { id: "groceries", label: "Groceries" },
] as const;

export function firstTask(value: unknown) {
  return firstTasks.find(({ id }) => id === value)?.id;
}

const firstTaskKey = (uid: string) => "flatly:first-task:" + uid;

export function rememberFirstTask(uid: string, value: FormDataEntryValue | null) {
  const task = firstTask(value);
  if (!task) return;
  try {
    localStorage.setItem(firstTaskKey(uid), task);
  } catch {
    // Account setup still works when browser storage is unavailable.
  }
}

export function takeFirstTask(uid: string) {
  try {
    const key = firstTaskKey(uid);
    const task = firstTask(localStorage.getItem(key));
    localStorage.removeItem(key);
    return task;
  } catch {
    return undefined;
  }
}

const tourDoneKey = (uid: string) => "flatly:tour-done:" + uid;

export function hasCompletedTour(uid: string) {
  try {
    return localStorage.getItem(tourDoneKey(uid)) === "1";
  } catch {
    return false;
  }
}

export function markTourCompleted(uid: string) {
  try {
    localStorage.setItem(tourDoneKey(uid), "1");
  } catch {
    // Ignore storage errors when browser storage is unavailable.
  }
}

export function clearTourCompleted(uid: string) {
  try {
    localStorage.removeItem(tourDoneKey(uid));
  } catch {
    // Ignore storage errors when browser storage is unavailable.
  }
}
