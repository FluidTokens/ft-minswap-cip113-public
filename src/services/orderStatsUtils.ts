import { OrderStatistics, OrderInfo } from './batcherOrders';

/**
 * Formatta le statistiche degli ordini in modo leggibile
 */
export function formatOrderStatistics(stats: OrderStatistics): string {
  const lines: string[] = [];

  lines.push('=== STATISTICHE ORDINI DA BATCHARE ===\n');

  // Riepilogo generale
  lines.push(`Totale ordini: ${stats.totalOrders}`);
  lines.push(`  - Ordini BUY (ADA → Token): ${stats.buyOrders}`);
  lines.push(`  - Ordini SELL (Token → ADA): ${stats.sellOrders}`);
  lines.push('');

  // Volumi
  lines.push('VOLUMI:');
  lines.push(`  - Volume ADA totale (BUY): ${formatAda(stats.totalAdaVolume)} ADA`);
  lines.push(`  - Volume Token totale (SELL): ${stats.totalTokenVolume.toString()} tokens`);
  lines.push(`  - Dimensione media ordine BUY: ${formatAda(BigInt(Math.floor(stats.avgOrderSize)))} ADA`);
  lines.push('');

  // Dettaglio ordini
  if (stats.orders.length > 0) {
    lines.push('DETTAGLIO ORDINI:');
    lines.push('');

    stats.orders.forEach((order, index) => {
      lines.push(`${index + 1}. ${order.orderType} Order`);
      lines.push(`   TX Hash: ${order.txHash.substring(0, 20)}...`);
      lines.push(`   Output Index: ${order.outputIndex}`);

      if (order.orderType === 'BUY') {
        lines.push(`   ADA da spendere: ${formatAda(order.adaAmount)} ADA`);
        lines.push(`   Token attesi: ${order.expectedTokenAmount.toString()}`);
      } else {
        lines.push(`   Token da vendere: ${order.expectedTokenAmount.toString()}`);
        lines.push(`   ADA attesi: ${formatAda(order.adaAmount)} ADA`);
      }

      lines.push(`   Batcher Fee: ${formatAda(order.batcherFee)} ADA`);

      if (order.userPkh) {
        lines.push(`   User PKH: ${order.userPkh.substring(0, 20)}...`);
      }

      lines.push('');
    });
  }

  return lines.join('\n');
}

/**
 * Formatta ADA da lovelace
 */
function formatAda(lovelace: bigint): string {
  const ada = Number(lovelace) / 1_000_000;
  return ada.toFixed(6);
}

/**
 * Ottiene un riepilogo compatto delle statistiche
 */
export function getOrdersSummary(stats: OrderStatistics): {
  total: number;
  buy: number;
  sell: number;
  adaVolume: string;
  tokenVolume: string;
} {
  return {
    total: stats.totalOrders,
    buy: stats.buyOrders,
    sell: stats.sellOrders,
    adaVolume: formatAda(stats.totalAdaVolume),
    tokenVolume: stats.totalTokenVolume.toString(),
  };
}

/**
 * Filtra ordini per tipo
 */
export function filterOrdersByType(
  stats: OrderStatistics,
  type: 'BUY' | 'SELL'
): OrderInfo[] {
  return stats.orders.filter(order => order.orderType === type);
}

/**
 * Ottiene gli ordini ordinati per dimensione (dal più grande al più piccolo)
 */
export function getOrdersSortedBySize(stats: OrderStatistics): OrderInfo[] {
  return [...stats.orders].sort((a, b) => {
    const sizeA = a.orderType === 'BUY' ? a.adaAmount : a.expectedTokenAmount;
    const sizeB = b.orderType === 'BUY' ? b.adaAmount : b.expectedTokenAmount;
    return Number(sizeB - sizeA);
  });
}
