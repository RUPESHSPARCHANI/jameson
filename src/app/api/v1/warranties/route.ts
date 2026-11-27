import { NextRequest, NextResponse } from 'next/server';
import { authenticateApiKey } from '@/lib/auth';
import { getWarranties, addWarranty, addWebhookLog } from '@/lib/db';
import { generateGoogleCalendarUrl } from '@/lib/calendar';
import { WarrantyItem } from '@/lib/types';
import { dispatchOutboundWebhook } from '@/lib/webhooks';

/**
 * GET /api/v1/warranties
 * List warranties with optional status or category filter.
 * Secured with x-api-key.
 */
export async function GET(request: NextRequest) {
  try {
    const auth = await authenticateApiKey(request);
    if (!auth.isValid) {
      return NextResponse.json({ success: false, error: auth.error }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const category = searchParams.get('category');
    const query = searchParams.get('q')?.toLowerCase();

    let list = getWarranties();

    if (status) {
      list = list.filter(w => w.status.toLowerCase() === status.toLowerCase());
    }
    if (category) {
      list = list.filter(w => w.category.toLowerCase() === category.toLowerCase());
    }
    if (query) {
      list = list.filter(w => 
        w.productName.toLowerCase().includes(query) ||
        w.brand.toLowerCase().includes(query) ||
        w.serialNumber?.toLowerCase().includes(query)
      );
    }

    return NextResponse.json({
      success: true,
      statusCode: 200,
      count: list.length,
      data: list
    });
  } catch (err: unknown) {
    const e = err as Error;
    return NextResponse.json({ success: false, error: e.message }, { status: 500 });
  }
}

/**
 * POST /api/v1/warranties
 * Direct programmatic creation of a warranty.
 * Secured with x-api-key.
 */
export async function POST(request: NextRequest) {
  try {
    const auth = await authenticateApiKey(request);
    if (!auth.isValid) {
      return NextResponse.json({ success: false, error: auth.error }, { status: 401 });
    }

    const body = await request.json();
    if (!body.productName || !body.brand || !body.warrantyExpiryDate) {
      return NextResponse.json(
        {
          success: false,
          error: 'Required fields: productName, brand, warrantyExpiryDate (YYYY-MM-DD)'
        },
        { status: 400 }
      );
    }

    const warrantyId = `wnt-${Date.now()}`;
    const calUrl = generateGoogleCalendarUrl({
      title: `Warranty Expiry: ${body.productName}`,
      details: body.coverageSummary || `Warranty coverage for ${body.productName}`,
      dateStr: body.warrantyExpiryDate
    });

    const newWarranty: WarrantyItem = {
      id: warrantyId,
      productName: body.productName,
      brand: body.brand,
      model: body.model,
      serialNumber: body.serialNumber,
      category: body.category || 'Electronics',
      purchaseDate: body.purchaseDate || new Date().toISOString().split('T')[0],
      purchasePrice: body.purchasePrice,
      retailer: body.retailer,
      warrantyPeriodMonths: body.warrantyPeriodMonths || 12,
      warrantyExpiryDate: body.warrantyExpiryDate,
      warrantyType: body.warrantyType || 'Standard Manufacturer',
      status: 'ACTIVE',
      coverageSummary: body.coverageSummary || 'Standard manufacturer coverage',
      supportContact: body.supportContact,
      sourceChannel: 'manual',
      calendarUrl: calUrl,
      services: Array.isArray(body.services) ? body.services : [],
      createdAt: new Date().toISOString()
    };

    addWarranty(newWarranty);

    addWebhookLog({
      type: 'INBOUND',
      channel: 'REST API',
      direction: 'IN',
      payload: body,
      status: 201,
      timestamp: new Date().toISOString(),
      summary: `Created warranty for "${newWarranty.productName}" via POST /api/v1/warranties`
    });

    dispatchOutboundWebhook('warranty.created', {
      warrantyId: newWarranty.id,
      productName: newWarranty.productName,
      warrantyExpiryDate: newWarranty.warrantyExpiryDate
    }).catch(() => {});

    return NextResponse.json(
      {
        success: true,
        statusCode: 201,
        message: 'Warranty created successfully',
        data: newWarranty
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    const e = err as Error;
    return NextResponse.json({ success: false, error: e.message }, { status: 500 });
  }
}
