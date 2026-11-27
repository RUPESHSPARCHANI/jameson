import { NextRequest, NextResponse } from 'next/server';
import { authenticateApiKey } from '@/lib/auth';
import { getApiKeys, createApiKeyInDb, revokeApiKeyInDb } from '@/lib/db';

/**
 * Manage Developer API Keys
 * GET / POST / DELETE
 * Fulfills Requirement #6: API Key Authentication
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
      data: getApiKeys()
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

    const body = await request.json().catch(() => ({}));
    const name = body.name || 'New External Client Key';
    const newKey = createApiKeyInDb(name);

    return NextResponse.json({
      success: true,
      statusCode: 201,
      message: 'New API Key generated successfully.',
      data: newKey
    }, { status: 201 });
  } catch (err: unknown) {
    const e = err as Error;
    return NextResponse.json({ success: false, error: e.message }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const auth = await authenticateApiKey(request);
    if (!auth.isValid) {
      return NextResponse.json({ success: false, error: auth.error }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const keyId = searchParams.get('id');

    if (!keyId) {
      return NextResponse.json({ success: false, error: 'Query parameter "id" is required' }, { status: 400 });
    }

    const revoked = revokeApiKeyInDb(keyId);
    if (!revoked) {
      return NextResponse.json({ success: false, error: 'Key not found' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      statusCode: 200,
      message: `API Key "${keyId}" has been revoked.`
    });
  } catch (err: unknown) {
    const e = err as Error;
    return NextResponse.json({ success: false, error: e.message }, { status: 500 });
  }
}
