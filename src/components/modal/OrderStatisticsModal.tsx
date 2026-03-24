'use client';

import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import {
  getOrdersStatistics,
  OrderStatistics,
  OrderInfo,
} from '@/services/batcherOrders';
import {
  BarChart3,
  TrendingUp,
  TrendingDown,
  Loader2,
  RefreshCw,
  ArrowUpCircle,
  ArrowDownCircle,
  Coins,
  Activity,
} from 'lucide-react';

export function OrderStatisticsModal() {
  const [open, setOpen] = useState(false);
  const [stats, setStats] = useState<OrderStatistics | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadStatistics = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getOrdersStatistics();
      setStats(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error loading statistics');
      console.error('Error loading statistics:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenChange = (isOpen: boolean) => {
    setOpen(isOpen);
    if (isOpen && !stats) {
      loadStatistics();
    }
  };

  const formatAda = (lovelace: bigint): string => {
    const ada = Number(lovelace) / 1_000_000;
    return ada.toFixed(2);
  };

  const formatTokens = (amount: bigint): string => {
    const num = Number(amount);
    if (num >= 1_000_000) {
      return (num / 1_000_000).toFixed(2) + 'M';
    } else if (num >= 1_000) {
      return (num / 1_000).toFixed(2) + 'K';
    }
    return num.toLocaleString();
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button size='lg' className='gap-2'>
          <BarChart3 className='h-5 w-5' />
          Order Statistics
        </Button>
      </DialogTrigger>
      <DialogContent className='h-[90vh] max-h-[95vh] w-[1400px] max-w-[95vw]'>
        <DialogHeader className='space-y-3 pb-4'>
          <div className='flex items-center justify-between'>
            <DialogTitle className='text-2xl'>
              Pending Orders Statistics
            </DialogTitle>
            {stats && (
              <Button
                variant='outline'
                size='sm'
                onClick={loadStatistics}
                disabled={loading}
                className='gap-2'
              >
                <RefreshCw
                  className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`}
                />
                Refresh
              </Button>
            )}
          </div>
          <DialogDescription className='text-base'>
            Complete overview of pending orders in the pool
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className='flex flex-col items-center justify-center gap-4 py-20'>
            <Loader2 className='text-primary h-12 w-12 animate-spin' />
            <p className='text-muted-foreground'>Loading order statistics...</p>
          </div>
        ) : error ? (
          <div className='flex flex-col items-center justify-center gap-4 py-12'>
            <div className='border-destructive bg-destructive/10 max-w-md rounded-lg border p-6 text-center'>
              <p className='text-destructive mb-4 font-medium'>{error}</p>
              <Button
                variant='outline'
                onClick={loadStatistics}
                className='gap-2'
              >
                <RefreshCw className='h-4 w-4' />
                Try Again
              </Button>
            </div>
          </div>
        ) : stats ? (
          <div className='flex-1 overflow-hidden'>
            <ScrollArea className='h-[calc(90vh-12rem)]'>
              <div className='space-y-6 pr-6 pb-6'>
                {/* Summary Cards */}
                <div className='grid grid-cols-1 gap-6 lg:grid-cols-3'>
                  <Card className='border-2 transition-shadow hover:shadow-lg'>
                    <CardHeader className='pb-3'>
                      <div className='flex items-center justify-between'>
                        <CardTitle className='text-muted-foreground text-sm font-medium'>
                          Total Orders
                        </CardTitle>
                        <Activity className='text-muted-foreground h-5 w-5' />
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className='text-3xl font-bold'>
                        {stats.totalOrders}
                      </div>
                      <p className='text-muted-foreground mt-1 text-xs'>
                        Pending in pool
                      </p>
                    </CardContent>
                  </Card>

                  <Card className='border-2 border-green-500/20 bg-green-500/5 transition-shadow hover:shadow-lg'>
                    <CardHeader className='pb-3'>
                      <div className='flex items-center justify-between'>
                        <CardTitle className='text-sm font-medium text-green-700 dark:text-green-400'>
                          BUY Orders
                        </CardTitle>
                        <ArrowUpCircle className='h-5 w-5 text-green-500' />
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className='text-3xl font-bold text-green-600 dark:text-green-400'>
                        {stats.buyOrders}
                      </div>
                      <p className='text-muted-foreground mt-1 text-xs'>
                        ADA → Token
                      </p>
                    </CardContent>
                  </Card>

                  <Card className='border-2 border-red-500/20 bg-red-500/5 transition-shadow hover:shadow-lg'>
                    <CardHeader className='pb-3'>
                      <div className='flex items-center justify-between'>
                        <CardTitle className='text-sm font-medium text-red-700 dark:text-red-400'>
                          SELL Orders
                        </CardTitle>
                        <ArrowDownCircle className='h-5 w-5 text-red-500' />
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className='text-3xl font-bold text-red-600 dark:text-red-400'>
                        {stats.sellOrders}
                      </div>
                      <p className='text-muted-foreground mt-1 text-xs'>
                        Token → ADA
                      </p>
                    </CardContent>
                  </Card>
                </div>

                {/* Volume Stats */}
                <div className='grid grid-cols-1 gap-6 lg:grid-cols-2'>
                  <Card className='border-2'>
                    <CardHeader>
                      <div className='flex items-center gap-2'>
                        <TrendingUp className='h-5 w-5 text-green-500' />
                        <CardTitle>BUY Volume</CardTitle>
                      </div>
                    </CardHeader>
                    <CardContent className='space-y-4'>
                      <div>
                        <p className='text-muted-foreground mb-2 text-sm'>
                          Total ADA Volume
                        </p>
                        <div className='flex items-baseline gap-2'>
                          <span className='font-mono text-3xl font-bold'>
                            {formatAda(stats.totalAdaVolume)}
                          </span>
                          <span className='text-muted-foreground text-lg'>
                            ADA
                          </span>
                        </div>
                      </div>
                      <Separator />
                      <div className='grid grid-cols-2 gap-4 text-sm'>
                        <div>
                          <p className='text-muted-foreground'>Orders</p>
                          <p className='text-lg font-semibold'>
                            {stats.buyOrders}
                          </p>
                        </div>
                        <div>
                          <p className='text-muted-foreground'>Avg Size</p>
                          <p className='font-mono text-lg font-semibold'>
                            {stats.buyOrders > 0
                              ? formatAda(
                                  BigInt(Math.floor(stats.avgOrderSize))
                                )
                              : '0'}{' '}
                            ₳
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  <Card className='border-2'>
                    <CardHeader>
                      <div className='flex items-center gap-2'>
                        <TrendingDown className='h-5 w-5 text-red-500' />
                        <CardTitle>SELL Volume</CardTitle>
                      </div>
                    </CardHeader>
                    <CardContent className='space-y-4'>
                      <div>
                        <p className='text-muted-foreground mb-2 text-sm'>
                          Total Token Volume
                        </p>
                        <div className='flex items-baseline gap-2'>
                          <span className='font-mono text-3xl font-bold'>
                            {formatTokens(stats.totalTokenVolume)}
                          </span>
                          <span className='text-muted-foreground text-lg'>
                            tokens
                          </span>
                        </div>
                      </div>
                      <Separator />
                      <div className='grid grid-cols-2 gap-4 text-sm'>
                        <div>
                          <p className='text-muted-foreground'>Orders</p>
                          <p className='text-lg font-semibold'>
                            {stats.sellOrders}
                          </p>
                        </div>
                        <div>
                          <p className='text-muted-foreground'>Avg Size</p>
                          <p className='font-mono text-lg font-semibold'>
                            {stats.sellOrders > 0
                              ? formatTokens(
                                  stats.totalTokenVolume /
                                    BigInt(stats.sellOrders)
                                )
                              : '0'}
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Order Details */}
                {stats.orders.length > 0 ? (
                  <Card className='border-2'>
                    <CardHeader>
                      <div className='flex items-center justify-between'>
                        <CardTitle className='text-xl'>Order Details</CardTitle>
                        <Badge variant='secondary' className='text-sm'>
                          {stats.orders.length}{' '}
                          {stats.orders.length === 1 ? 'order' : 'orders'}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className='space-y-4'>
                        {stats.orders.map((order, index) => (
                          <div key={`${order.txHash}-${order.outputIndex}`}>
                            {index > 0 && <Separator className='my-6' />}
                            <OrderDetailsCard order={order} index={index} />
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                ) : (
                  <Card className='border-2 border-dashed py-16 text-center'>
                    <CardContent>
                      <Activity className='text-muted-foreground mx-auto mb-4 h-12 w-12 opacity-50' />
                      <p className='text-muted-foreground mb-2 text-lg font-medium'>
                        No orders to batch
                      </p>
                      <p className='text-muted-foreground text-sm'>
                        There are currently no pending orders in the pool
                      </p>
                    </CardContent>
                  </Card>
                )}
              </div>
            </ScrollArea>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function OrderDetailsCard({
  order,
  index,
}: {
  order: OrderInfo;
  index: number;
}) {
  const formatAda = (lovelace: bigint): string => {
    const ada = Number(lovelace) / 1_000_000;
    return ada.toFixed(2);
  };

  const formatTokens = (amount: bigint): string => {
    const num = Number(amount);
    if (num >= 1_000_000) {
      return (num / 1_000_000).toFixed(2) + 'M';
    } else if (num >= 1_000) {
      return (num / 1_000).toFixed(2) + 'K';
    }
    return num.toLocaleString();
  };

  return (
    <div className='space-y-4'>
      <div className='flex items-center justify-between'>
        <div className='flex items-center gap-3'>
          <div className='bg-muted flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold'>
            {index + 1}
          </div>
          <Badge
            variant={order.orderType === 'BUY' ? 'default' : 'secondary'}
            className={
              order.orderType === 'BUY'
                ? 'border-green-500/20 bg-green-500/10 px-3 py-1 text-green-700 dark:text-green-400'
                : 'border-red-500/20 bg-red-500/10 px-3 py-1 text-red-700 dark:text-red-400'
            }
          >
            {order.orderType === 'BUY' ? '↑ BUY' : '↓ SELL'}
          </Badge>
        </div>
      </div>

      <div className='grid grid-cols-1 gap-4 md:grid-cols-2'>
        <div className='bg-muted/30 rounded-lg p-3'>
          <p className='text-muted-foreground mb-1 text-xs'>Transaction Hash</p>
          <p className='font-mono text-xs break-all'>
            {order.txHash.substring(0, 16)}...
            {order.txHash.substring(order.txHash.length - 8)}
          </p>
        </div>
        <div className='bg-muted/30 rounded-lg p-3'>
          <p className='text-muted-foreground mb-1 text-xs'>Output Index</p>
          <p className='font-mono text-sm font-semibold'>{order.outputIndex}</p>
        </div>
      </div>

      <div className='grid grid-cols-1 gap-4 lg:grid-cols-3'>
        {order.orderType === 'BUY' ? (
          <>
            <div className='rounded-lg border border-green-500/20 bg-green-500/5 p-4'>
              <p className='text-muted-foreground mb-2 text-xs'>Input Amount</p>
              <div className='flex items-baseline gap-1'>
                <p className='font-mono text-xl font-bold text-green-700 dark:text-green-400'>
                  {formatAda(order.adaAmount)}
                </p>
                <span className='text-muted-foreground text-sm'>ADA</span>
              </div>
            </div>
            <div className='bg-muted/30 rounded-lg p-4'>
              <p className='text-muted-foreground mb-2 text-xs'>
                Expected Output
              </p>
              <div className='flex items-baseline gap-1'>
                <p className='font-mono text-xl font-bold'>
                  {formatTokens(order.expectedTokenAmount)}
                </p>
                <span className='text-muted-foreground text-sm'>tokens</span>
              </div>
            </div>
          </>
        ) : (
          <>
            <div className='rounded-lg border border-red-500/20 bg-red-500/5 p-4'>
              <p className='text-muted-foreground mb-2 text-xs'>Input Amount</p>
              <div className='flex items-baseline gap-1'>
                <p className='font-mono text-xl font-bold text-red-700 dark:text-red-400'>
                  {formatTokens(order.expectedTokenAmount)}
                </p>
                <span className='text-muted-foreground text-sm'>tokens</span>
              </div>
            </div>
            <div className='bg-muted/30 rounded-lg p-4'>
              <p className='text-muted-foreground mb-2 text-xs'>
                Expected Output
              </p>
              <div className='flex items-baseline gap-1'>
                <p className='font-mono text-xl font-bold'>
                  {formatAda(order.adaAmount)}
                </p>
                <span className='text-muted-foreground text-sm'>ADA</span>
              </div>
            </div>
          </>
        )}
        <div className='bg-muted/30 rounded-lg p-4'>
          <p className='text-muted-foreground mb-2 text-xs'>Batcher Fee</p>
          <div className='flex items-baseline gap-1'>
            <p className='font-mono text-xl font-bold'>
              {formatAda(order.batcherFee)}
            </p>
            <span className='text-muted-foreground text-sm'>ADA</span>
          </div>
        </div>
      </div>

      {order.userPkh && (
        <div className='bg-muted/30 rounded-lg p-3'>
          <p className='text-muted-foreground mb-1 text-xs'>
            User Public Key Hash
          </p>
          <p className='font-mono text-xs break-all'>{order.userPkh}</p>
        </div>
      )}
    </div>
  );
}
