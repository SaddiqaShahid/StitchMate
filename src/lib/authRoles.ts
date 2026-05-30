/**
 * user_roles may have multiple rows per user (e.g. user + tailor).
 * Pick one canonical dashboard role: admin > tailor > user.
 */
export function resolvePrimaryRole(roles: string[]): string {
  const set = new Set(roles.filter(Boolean));
  if (set.has('admin')) return 'admin';
  if (set.has('tailor')) return 'tailor';
  return 'user';
}
