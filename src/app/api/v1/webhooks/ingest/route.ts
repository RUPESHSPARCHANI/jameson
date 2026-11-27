import { NextRequest, NextResponse } from 'next/server';
import { authenticateApiKey } from '@/lib/auth';
import { parseUnstructuredWarrantyMessage } from '@/lib/gemini';
import { addWarranty, addWebhookLog } from '@/lib/db';
import { dispatchOutboundWebhook } from '@/lib/webhooks';
import { generateGoogleCalendarUrl } from '@/lib/calendar';
import { WarrantyItem } from '@/lib/types';

/**
 * POST /api/v1/webhooks/ingest
 * Inbound Webhook: Accepts raw natural language or JSON from WhatsApp, Telegram, Instagram, E-Commerce, or Apps.
 * Fulfills Requirements #3 (Gemini AI), #4 (REST Export), #5 (Webhooks), #6 (API Key Auth)
 */
export async function POST(request: NextRequest) {
  try {
    // 1. Authenticate API Key
    const auth = await authenticateApiKey(request);
    if (!auth.isValid) {
      addWebhookLog({
        type: 'INBOUND',
        channel: 'unauthorized_client',
        direction: 'IN',
        payload: { error: auth.error },
        status: 401,
        timestamp: new Date().toISOString(),
        summary: 'Rejected inbound webhook request: Unauthorized (invalid/missing x-api-key)'
      });

      return NextResponse.json(
        {
          success: false,
          error: auth.error,
          statusCode: 401
        },
        { status: 401 }
      );
    }

    // 2. Parse request payload
    const body = await request.json().catch(() => ({}));
    const rawText = body.text || body.message || body.body || JSON.stringify(body);
    const channel = body.channel || body.source || 'whatsapp';
    const sender = body.sender || body.from || 'User';

    if (!rawText || rawText.trim() === '{}') {
      return NextResponse.json(
        {
          success: false,
          error: 'Missing payload. Please provide "text" or "message" in the request body.',
          statusCode: 400
        },
        { status: 400 }
      );
    }

    // 3. Delegate to Gemini 2.0 Flash Extraction Agent
    const extracted = await parseUnstructuredWarrantyMessage(rawText, channel);

    // 4. Generate 1-Click Google Calendar URLs
    const calUrl = generateGoogleCalendarUrl({
      title: `Warranty Expiry: ${extracted.productName}`,
      details: `${extracted.coverageSummary}\nSupport: ${extracted.supportContact || 'N/A'}\nRetailer: ${extracted.retailer || 'N/A'}`,
      dateStr: extracted.warrantyExpiryDate
    });

    const warrantyId = `wnt-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;

    const newWarranty: WarrantyItem = {
      id: warrantyId,
      productName: extracted.productName,
      brand: extracted.brand,
      model: extracted.model,
      serialNumber: extracted.serialNumber,
      category: extracted.category,
      purchaseDate: extracted.purchaseDate,
      purchasePrice: extracted.purchasePrice,
      retailer: extracted.retailer,
      warrantyPeriodMonths: extracted.warrantyPeriodMonths,
      warrantyExpiryDate: extracted.warrantyExpiryDate,
      warrantyType: extracted.warrantyType,
      status: 'ACTIVE',
      coverageSummary: extracted.coverageSummary,
      supportContact: extracted.supportContact,
      sourceChannel: channel as any,
      calendarUrl: calUrl,
      services: extracted.services.map((srv, idx) => ({
        id: `srv-${warrantyId}-${idx + 1}`,
        warrantyId,
        serviceName: srv.serviceName,
        dueDate: srv.dueDate,
        status: 'PENDING',
        notes: srv.notes,
        calendarUrl: generateGoogleCalendarUrl({
          title: `${srv.serviceName} (${extracted.productName})`,
          details: srv.notes,
          dateStr: srv.dueDate
        })
      })),
      createdAt: new Date().toISOString()
    };

    // 5. Save to database
    addWarranty(newWarranty);

    // 6. Log inbound webhook event
    addWebhookLog({
      type: 'INBOUND',
      channel,
      direction: 'IN',
      payload: body,
      status: 201,
      timestamp: new Date().toISOString(),
      summary: `Extracted & registered "${newWarranty.productName}" from ${channel} (Sender: ${sender})`
    });

    // 7. Dispatch Outbound Webhook to notification subscribers
    dispatchOutboundWebhook('warranty.created', {
      warrantyId: newWarranty.id,
      productName: newWarranty.productName,
      brand: newWarranty.brand,
      warrantyExpiryDate: newWarranty.warrantyExpiryDate,
      calendarUrl: newWarranty.calendarUrl,
      sourceChannel: channel
    }).catch(err => console.error('Outbound webhook dispatch error:', err));

    // 8. Return standard JSON response with 201 Created
    return NextResponse.json(
      {
        success: true,
        statusCode: 201,
        message: 'Warranty and service reminders registered successfully by Gemini Agent.',
        data: {
          warranty: newWarranty,
          autoReply: extracted.autoReplyMessage,
          googleCalendarUrl: calUrl,
          totalServicesScheduled: newWarranty.services.length
        }
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    const err = error as Error;
    console.error('Ingest Webhook Error:', err);
    return NextResponse.json(
      {
        success: false,
        error: err.message || 'Internal server error while processing webhook',
        statusCode: 500
      },
      { status: 500 }
    );
  }
}
