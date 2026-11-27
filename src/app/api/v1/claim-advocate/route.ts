import { NextRequest, NextResponse } from 'next/server';
import { authenticateApiKey } from '@/lib/auth';
import { askClaimAdvocate } from '@/lib/gemini';
import { getWarrantyById, addWebhookLog } from '@/lib/db';
import { dispatchOutboundWebhook } from '@/lib/webhooks';

/**
 * POST /api/v1/claim-advocate
 * AI Claim Advocate: Evaluates warranty coverage, drafts legal dispute letters, and offers triage advice.
 */
export async function POST(request: NextRequest) {
  try {
    const auth = await authenticateApiKey(request);
    if (!auth.isValid) {
      return NextResponse.json({ success: false, error: auth.error }, { status: 401 });
    }

    const body = await request.json();
    const { warrantyId, productName, brand, issueDescription, purchaseDate, warrantyExpiryDate, coverageSummary } = body;

    if (!issueDescription) {
      return NextResponse.json(
        { success: false, error: 'Please describe the issue or problem in "issueDescription".' },
        { status: 400 }
      );
    }

    let finalProduct = productName || 'Product';
    let finalBrand = brand || 'Manufacturer';
    let finalPurchaseDate = purchaseDate || '2026-01-01';
    let finalExpiryDate = warrantyExpiryDate || '2027-01-01';
    let finalCoverage = coverageSummary || 'Standard manufacturer parts and labor warranty.';

    // If existing warrantyId is provided, pull exact details
    if (warrantyId) {
      const item = getWarrantyById(warrantyId);
      if (item) {
        finalProduct = item.productName;
        finalBrand = item.brand;
        finalPurchaseDate = item.purchaseDate;
        finalExpiryDate = item.warrantyExpiryDate;
        finalCoverage = item.coverageSummary;
      }
    }

    // Call Gemini 2.0 Flash Claim Advocate
    const evaluation = await askClaimAdvocate({
      productName: finalProduct,
      brand: finalBrand,
      purchaseDate: finalPurchaseDate,
      warrantyExpiryDate: finalExpiryDate,
      coverageSummary: finalCoverage,
      issueDescription
    });

    // Log & notify
    addWebhookLog({
      type: 'INBOUND',
      channel: 'Claim Advocate',
      direction: 'IN',
      payload: { product: finalProduct, issue: issueDescription },
      status: 200,
      timestamp: new Date().toISOString(),
      summary: `AI evaluated claim for "${finalProduct}": Result = ${evaluation.isCovered}`
    });

    dispatchOutboundWebhook('claim.initiated', {
      productName: finalProduct,
      isCovered: evaluation.isCovered,
      confidenceScore: evaluation.confidenceScore
    }).catch(() => {});

    return NextResponse.json({
      success: true,
      statusCode: 200,
      data: {
        product: finalProduct,
        brand: finalBrand,
        evaluation
      }
    });
  } catch (err: unknown) {
    const e = err as Error;
    return NextResponse.json({ success: false, error: e.message }, { status: 500 });
  }
}
