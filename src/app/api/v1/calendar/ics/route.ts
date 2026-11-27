import { NextRequest, NextResponse } from 'next/server';
import { generateIcsContent } from '@/lib/calendar';
import { getWarrantyById } from '@/lib/db';

/**
 * GET /api/v1/calendar/ics?warrantyId=...
 * Exports an RFC 5545 iCalendar (.ics) file for seamless import into Google Calendar, Apple Calendar, or Outlook.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const warrantyId = searchParams.get('warrantyId');
  const title = searchParams.get('title') || 'Warranty Expiration Reminder';
  const dateStr = searchParams.get('date') || new Date().toISOString().split('T')[0];
  const details = searchParams.get('details') || 'Maintenance and warranty reminder managed by WarrantIQ AI.';

  let finalTitle = title;
  let finalDate = dateStr;
  let finalDetails = details;

  if (warrantyId) {
    const item = getWarrantyById(warrantyId);
    if (item) {
      finalTitle = `Warranty Expiry: ${item.productName}`;
      finalDate = item.warrantyExpiryDate;
      finalDetails = `${item.coverageSummary}\nBrand: ${item.brand}\nSupport: ${item.supportContact || 'N/A'}`;
    }
  }

  const icsBody = generateIcsContent({
    title: finalTitle,
    dateStr: finalDate,
    details: finalDetails
  });

  return new NextResponse(icsBody, {
    status: 200,
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="warrantiq-reminder-${finalDate}.ics"`,
    }
  });
}
