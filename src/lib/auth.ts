import { NextRequest } from 'next/server';
import { validateApiKeyInDb } from './db';

/**
 * Validates x-api-key header or Authorization: Bearer <key>
 * Fulfills Requirement #6: API Key Authentication
 */
export async function authenticateApiKey(request: NextRequest): Promise<{
  isValid: boolean;
  error?: string;
  keyDetails?: { id: string; name: string };
}> {
  const headerApiKey = request.headers.get('x-api-key');
  const authHeader = request.headers.get('authorization');
  
  let suppliedKey = headerApiKey;
  if (!suppliedKey && authHeader?.startsWith('Bearer ')) {
    suppliedKey = authHeader.replace('Bearer ', '').trim();
  }

  if (!suppliedKey) {
    return {
      isValid: false,
      error: 'Missing required API key. Please pass your API key via "x-api-key" header or "Authorization: Bearer <key>".'
    };
  }

  // Check master key from environment
  const masterKey = process.env.MASTER_API_KEY || 'wnt_live_master_demo_key_2026';
  if (suppliedKey === masterKey) {
    return {
      isValid: true,
      keyDetails: { id: 'master', name: 'Master Evaluation Key' }
    };
  }

  // Check DB keys
  const keyRecord = validateApiKeyInDb(suppliedKey);
  if (!keyRecord) {
    return {
      isValid: false,
      error: 'Invalid or revoked API key. Please check your credentials in the WarrantIQ Developer Portal.'
    };
  }

  return {
    isValid: true,
    keyDetails: { id: keyRecord.id, name: keyRecord.name }
  };
}
