export function localDateTimeTimestamp(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const [, year, month, day, hour, minute] = match.map(Number);
  const date = new Date(year, month - 1, day, hour, minute, 0, 0);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day || date.getHours() !== hour || date.getMinutes() !== minute) return null;
  return date.getTime();
}

export function isFutureInterval(startsAt: string, endsAt: string, now = Date.now()) {
  const start = localDateTimeTimestamp(startsAt);
  const end = localDateTimeTimestamp(endsAt);
  return start !== null && end !== null && start > now && end > start;
}
