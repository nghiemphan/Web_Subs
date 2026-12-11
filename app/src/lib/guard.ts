import { notFound } from 'next/navigation';
import { requireRole, type Role } from './auth';
import { requireUser } from './web';

export async function requirePage(role: Role) {
  const user = await requireUser();
  try { requireRole(user, role); } catch { notFound(); }
  return user;
}
