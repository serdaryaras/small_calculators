const BANNER_STYLES = {
  pass: "border-green-500 bg-green-100 text-green-900 dark:bg-green-950 dark:text-green-100",
  fail: "border-red-500 bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-100",
  na: "border-[var(--card-border)] bg-[var(--background)] text-[var(--muted)]",
};

export function complianceBannerClass(pass: boolean | null): string {
  if (pass === true) return BANNER_STYLES.pass;
  if (pass === false) return BANNER_STYLES.fail;
  return BANNER_STYLES.na;
}
