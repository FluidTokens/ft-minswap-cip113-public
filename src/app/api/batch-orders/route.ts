// app/api/batch-orders/route.ts
import { NextResponse } from 'next/server';
import { batchAllOrders } from '@/services/serverBatcherOrders';
import type { BatchAllOrdersResponse } from '@/services/batcherOrders';

/**
 * POST /api/batch-orders
 *
 * Batch all pending orders using server-side wallet
 *
 * The wallet mnemonic is read from BATCHER_WALLET_MNEMONIC environment variable
 *
 * @returns BatchAllOrdersResponse with successful and failed orders
 */
export async function POST() {
  try {
    // Get mnemonic from environment variable
    const mnemonic = process.env.BATCHER_WALLET_MNEMONIC;

    if (!mnemonic) {
      return NextResponse.json(
        {
          error: 'BATCHER_WALLET_MNEMONIC environment variable is not set',
          message: 'Server configuration error: missing wallet credentials'
        },
        { status: 500 }
      );
    }

    console.log('🚀 Starting batch order processing via API...');

    // Process all orders
    const result: BatchAllOrdersResponse = await batchAllOrders(mnemonic);

    console.log('✅ Batch processing completed');
    console.log(`   Total: ${result.totalOrders}`);
    console.log(`   Success: ${result.successCount}`);
    console.log(`   Failed: ${result.failureCount}`);

    // Return successful response
    return NextResponse.json(result, { status: 200 });

  } catch (error) {
    console.error('❌ Error in batch-orders API:', error);

    return NextResponse.json(
      {
        error: 'Failed to batch orders',
        message: error instanceof Error ? error.message : 'Unknown error occurred',
        details: error instanceof Error ? error.stack : undefined
      },
      { status: 500 }
    );
  }
}