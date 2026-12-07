// Prüft, ob ein Ereignis noch gelöscht werden darf (#192).
export function canDeleteEvent(date, endTime, now = new Date()) {
  const eventEnd = new Date(`${date}T${endTime}`);

  return now < eventEnd;
}