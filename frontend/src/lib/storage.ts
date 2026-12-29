/** Today's AI plan contains task text, so it is removed on logout. */
export const PLAN_KEY = "taskmind.plan";

/** localStorage can be blocked by privacy settings. The app must still work without it. */
export const storage = {
  get(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string | null) {
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch {
      // Nothing is remembered after a reload, which is acceptable.
    }
  },
};
