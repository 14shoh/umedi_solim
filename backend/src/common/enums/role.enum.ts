export enum Role {
  SUPER_ADMIN = 'SUPER_ADMIN',
  ADMIN = 'ADMIN',
  /** Consultation/exam staff — own queue, own salary. */
  DOCTOR = 'DOCTOR',
  /** Procedure staff (УЗИ, массаж, etc.) — same queue/salary access as DOCTOR. */
  SPECIALIST = 'SPECIALIST',
}

/** Both DOCTOR and SPECIALIST are "staff with a queue" — everywhere that
 * distinction matters (own-queue guards, salary/stats scoping) they're
 * treated identically; only their login role label differs. */
export function isStaffRole(role: Role): boolean {
  return role === Role.DOCTOR || role === Role.SPECIALIST;
}
