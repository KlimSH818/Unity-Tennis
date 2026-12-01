// Court limits are shared by the allocator, calendar and both Firebase workspaces.
export const courtKinds = ['training', 'match', 'fitness', 'sand'];
export const isTennis = kind => kind === 'training' || kind === 'match';
export const overlaps = (a, b) => a.date === b.date && a.start < b.end && b.start < a.end;
export const staffOf = slot => [...new Set([slot?.coachId, slot?.supportCoachId].filter(Boolean))];

export function courtFormat(slot, booking) {
  if (['singles', 'doubles'].includes(slot?.format)) return slot.format;
  if (booking?.format === 'doubles') return 'doubles';
  // Existing four-person drills retain their roster when the day board is upgraded.
  return booking?.format !== 'singles' && (slot?.participants || 0) > 2 ? 'doubles' : 'singles';
}
export function destinationFormat(slot, booking, targetKind) {
  if (isTennis(targetKind) && !isTennis(slot.kind) && slot.participants > 2) return 'doubles';
  return courtFormat(slot, booking);
}
export function sessionCapacity(resource, booking, slot) {
  const limit = resource.kind === 'fitness' ? 5 : resource.kind === 'sand' ? 2 :
    courtFormat(slot, booking) === 'doubles' ? 4 : 2;
  return Math.min(resource.capacity, limit);
}
export function writeStaff(slot, ids) {
  const unique = [...new Set(ids.filter(Boolean))];
  slot.coachId = unique[0] || null;
  if (unique.length > 1) slot.supportCoachId = unique[1];
  else delete slot.supportCoachId;
  slot.coachPending = !slot.coachId;
}
export function matchCrewAt(slots, date, minute) {
  return [...new Set(slots.filter(s => s.kind === 'match' && s.date === date &&
    s.start <= minute && minute < s.end).flatMap(staffOf))];
}
export function fitsMatchTeam(slot, otherSlots, staff = staffOf(slot)) {
  if (slot.kind !== 'match') return true;
  const duties = otherSlots.filter(s => s.kind === 'match' && overlaps(slot, s));
  const times = new Set([slot.start, ...duties.map(s => Math.max(slot.start, s.start))]);
  return [...times].every(t => new Set([...staff, ...matchCrewAt(duties, slot.date, t)]).size <= 2);
}
