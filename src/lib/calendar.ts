/**
 * Utilities for 1-Click Calendar Sync (Google Calendar & Apple/Outlook iCal)
 */

export function generateGoogleCalendarUrl(params: {
  title: string;
  details: string;
  dateStr: string; // YYYY-MM-DD
  location?: string;
}): string {
  const { title, details, dateStr, location = 'Online / Authorized Service Center' } = params;
  
  // Format dates: YYYYMMDDTHHmmssZ
  const cleanDate = dateStr.replace(/-/g, '');
  const startDateTime = `${cleanDate}T090000Z`;
  const endDateTime = `${cleanDate}T100000Z`;

  const baseUrl = 'https://calendar.google.com/calendar/render';
  const query = new URLSearchParams({
    action: 'TEMPLATE',
    text: `🛡️ ${title}`,
    details: `${details}\n\nAutomated by WarrantIQ AI (https://warrantiq.ai)`,
    location,
    dates: `${startDateTime}/${endDateTime}`,
  });

  return `${baseUrl}?${query.toString()}`;
}

export function generateIcsContent(params: {
  title: string;
  details: string;
  dateStr: string; // YYYY-MM-DD
  location?: string;
}): string {
  const { title, details, dateStr, location = 'Authorized Service Center' } = params;
  const cleanDate = dateStr.replace(/-/g, '');
  const now = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//WarrantIQ AI//Warranty Reminder//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:warrantiq-${Date.now()}@warrantiq.ai`,
    `DTSTAMP:${now}`,
    `DTSTART:${cleanDate}T090000Z`,
    `DTEND:${cleanDate}T100000Z`,
    `SUMMARY:🛡️ ${title}`,
    `DESCRIPTION:${details.replace(/\n/g, '\\n')}`,
    `LOCATION:${location}`,
    'STATUS:CONFIRMED',
    'BEGIN:VALARM',
    'TRIGGER:-P7D',
    'ACTION:DISPLAY',
    `DESCRIPTION:Reminder: ${title} in 7 days!`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}
