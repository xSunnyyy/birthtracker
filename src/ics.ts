import { addDays, type Task } from './tasks'

const escape = (s: string) => s.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n')

/** Calendar lines may hold 75 bytes at most. Longer ones continue on a line that starts with a space. */
function fold(line: string) {
  const out: string[] = []
  let part = ''
  let bytes = 0
  for (const ch of line) {
    const size = new TextEncoder().encode(ch).length
    if (bytes + size > 74) { out.push(part); part = ''; bytes = 0 }
    part += ch
    bytes += size
  }
  return [...out, part].join('\r\n ')
}

export const forCalendar = (tasks: Task[]) => tasks.filter((t) => !t.done && t.due && t.due !== 'leaving')

/** All-day events. Ids stay the same, so importing again updates events in calendars that support it. */
export function toIcs(tasks: Task[], now = new Date()) {
  const day = (d: string) => d.replaceAll('-', '')
  const stamp = now.toISOString().replace(/[-:]|\.\d+/g, '')
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//First Light//Deadlines//EN',
    ...forCalendar(tasks).flatMap((t) => [
      'BEGIN:VEVENT',
      `UID:${t.id.replace(/[^\w-]/g, '-')}@first-light`,
      `DTSTAMP:${stamp}`,
      `SEQUENCE:${Math.floor(now.getTime() / 1000)}`,
      `DTSTART;VALUE=DATE:${day(t.due!)}`,
      `DTEND;VALUE=DATE:${day(addDays(t.due!, 1))}`,
      `SUMMARY:${escape(t.who ? `${t.title} (${t.who})` : t.title)}`,
      ...(t.note ? [`DESCRIPTION:${escape(t.note)}`] : []),
      'TRANSP:TRANSPARENT',
      'END:VEVENT',
    ]),
    'END:VCALENDAR', '',
  ].map(fold).join('\r\n')
}
