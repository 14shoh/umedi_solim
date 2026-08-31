/**
 * DOCTOR: consultation and examination only (e.g. gynecologist).
 * SPECIALIST: performs a specific procedure (ultrasound, massage, hijama, ...).
 * Both use the same queue/profile mechanics — this only categorizes them for
 * the reception UI and reporting.
 */
export enum StaffType {
  DOCTOR = 'DOCTOR',
  SPECIALIST = 'SPECIALIST',
}
