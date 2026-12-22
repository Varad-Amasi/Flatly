const key = (uid: string) => "flatly:pending:" + uid;
export function captureInvite() {
  if (location.pathname === "/join" && location.hash.startsWith("#invite=")) {
    sessionStorage.setItem("invite", location.hash.slice(8));
    history.replaceState(null, "", "/join");
  }
}
// Keep confirmation redirects free of invitation tokens. Only the registering
// account in this browser can resume this intent via the UI.
export function waitForConfirmation(uid: string, token: string) {
  localStorage.setItem(
    key(uid),
    String(Date.now() + 48 * 60 * 60 * 1000) + ":" + token,
  );
  sessionStorage.removeItem("invite");
}
export function pendingInvite(uid?: string) {
  const direct = sessionStorage.getItem("invite");
  if (direct || !uid) return direct;
  const saved = localStorage.getItem(key(uid));
  if (!saved) return null;
  const [until, token] = saved.split(":");
  if (Number(until) > Date.now() && /^[a-f0-9]{64}$/.test(token)) return token;
  return null;
}
export function clearInvite(uid?: string) {
  sessionStorage.removeItem("invite");
  if (uid) localStorage.removeItem(key(uid));
}
