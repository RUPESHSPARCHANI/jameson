import { NextRequest, NextResponse } from 'next/server';
import { authenticateApiKey } from '@/lib/auth';
import { getWarrantyById, deleteWarranty, updateWarranty } from '@/lib/db';

/**
 * Single warranty item operations
 * GET / DELETE / PATCH
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await authenticateApiKey(request);
    if (!auth.isValid) {
      return NextResponse.json({ success: false, error: auth.error }, { status: 401 });
    }

    const { id } = await params;
    const item = getWarrantyById(id);

    if (!item) {
      return NextResponse.json(
        { success: false, error: `Warranty with ID "${id}" not found.`, statusCode: 404 },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, statusCode: 200, data: item });
  } catch (err: unknown) {
    const e = err as Error;
    return NextResponse.json({ success: false, error: e.message }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await authenticateApiKey(request);
    if (!auth.isValid) {
      return NextResponse.json({ success: false, error: auth.error }, { status: 401 });
    }

    const { id } = await params;
    const deleted = deleteWarranty(id);

    if (!deleted) {
      return NextResponse.json(
        { success: false, error: `Warranty with ID "${id}" not found.`, statusCode: 404 },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      statusCode: 200,
      message: `Warranty "${id}" successfully removed.`
    });
  } catch (err: unknown) {
    const e = err as Error;
    return NextResponse.json({ success: false, error: e.message }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await authenticateApiKey(request);
    if (!auth.isValid) {
      return NextResponse.json({ success: false, error: auth.error }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();
    const updated = updateWarranty(id, body);

    if (!updated) {
      return NextResponse.json(
        { success: false, error: `Warranty with ID "${id}" not found.`, statusCode: 404 },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      statusCode: 200,
      message: 'Warranty updated successfully',
      data: updated
    });
  } catch (err: unknown) {
    const e = err as Error;
    return NextResponse.json({ success: false, error: e.message }, { status: 500 });
  }
}
