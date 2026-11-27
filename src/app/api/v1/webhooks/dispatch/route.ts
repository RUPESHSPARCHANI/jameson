import { NextRequest, NextResponse } from 'next/server';
import { authenticateApiKey } from '@/lib/auth';
import { getOutboundConfigs, addOutboundConfig, getWebhookLogs } from '@/lib/db';
import { dispatchOutboundWebhook } from '@/lib/webhooks';

/**
 * GET: Lists outbound webhook configurations & recent logs
 * POST: Triggers a simulated outbound webhook event (e.g. 30-day expiry reminder, service due)
 */
export async function GET(request: NextRequest) {
  try {
    const auth = await authenticateApiKey(request);
    if (!auth.isValid) {
      return NextResponse.json({ success: false, error: auth.error }, { status: 401 });
    }

    return NextResponse.json({
      success: true,
      statusCode: 200,
      data: {
        configs: getOutboundConfigs(),
        logs: getWebhookLogs()
      }
    });
  } catch (err: unknown) {
    const e = err as Error;
    return NextResponse.json({ success: false, error: e.message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await authenticateApiKey(request);
    if (!auth.isValid) {
      return NextResponse.json({ success: false, error: auth.error }, { status: 401 });
    }

    const body = await request.json();

    // If creating a new outbound webhook subscriber
    if (body.action === 'register') {
      if (!body.targetUrl || !body.name) {
        return NextResponse.json({ success: false, error: 'targetUrl and name are required' }, { status: 400 });
      }
      const newConfig = addOutboundConfig({
        name: body.name,
        targetUrl: body.targetUrl,
        secret: body.secret,
        events: body.events || ['warranty.created', 'warranty.expiring_soon', 'service.due'],
        isActive: true
      });
      return NextResponse.json({
        success: true,
        statusCode: 201,
        message: 'Outbound webhook registered successfully',
        data: newConfig
      }, { status: 201 });
    }

    // Default: Dispatch simulated event
    const eventType = body.event || 'warranty.expiring_soon';
    const eventData = body.data || {
      productName: 'Samsung 55" Neo QLED TV',
      daysRemaining: 13,
      warrantyExpiryDate: '2026-12-10',
      actionUrl: 'https://warrantiq.ai/claim'
    };

    const results = await dispatchOutboundWebhook(eventType, eventData);

    return NextResponse.json({
      success: true,
      statusCode: 200,
      message: `Outbound webhook "${eventType}" dispatched to ${results.length} configured targets.`,
      dispatchResults: results
    });
  } catch (err: unknown) {
    const e = err as Error;
    return NextResponse.json({ success: false, error: e.message }, { status: 500 });
  }
}
