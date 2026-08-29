export const SUBJECT_NAMES = { general: "General", dsa: "DSA", dbms: "DBMS", ml: "ML", os: "OS", cn: "CN" };
export const REVISABLE_SUBJECTS = ["dsa", "dbms"];
export const GOOD_SCORE_PCT = 80;
export const OK_SCORE_PCT = 50;
export const MIN_BAR_WIDTH_PCT = 3;

export function pctColor(pct) {
  if (pct >= GOOD_SCORE_PCT) return "text-green-600 dark:text-green-400";
  if (pct >= OK_SCORE_PCT) return "text-amber-600 dark:text-amber-400";
  return "text-red-500 dark:text-red-400";
}

export function barColor(pct) {
  if (pct >= GOOD_SCORE_PCT) return "bg-green-500";
  if (pct >= OK_SCORE_PCT) return "bg-amber-500";
  return "bg-red-500";
}

export function formatDate(dateStr) {
  try {
    return new Date(dateStr).toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  } catch {
    return "";
  }
}
