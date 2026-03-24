'use client';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  useCip113Address,
  useFetchAssetBalance,
  useSendCip113Token,
  useBatchOrders,
} from '@/hooks/use-mesh';

import { Wallet, Loader2 } from 'lucide-react';
import SingleAssetCard from '@/components/card/SingleAssetCard';
import { OrderStatisticsModal } from '@/components/modal/OrderStatisticsModal';

function Dashboard() {
  const addresses = useCip113Address();

  const { mutate: sendCip113Token, isPending: isSending } =
    useSendCip113Token();

  const { mutate: executeBatchOrders, isPending: isBatching } =
    useBatchOrders();

  const { data: cip113Balance, isLoading } = useFetchAssetBalance(
    addresses?.address
  );

  const handleBatchOrders = async () => {
    try {
      executeBatchOrders(undefined, {
        onSuccess: (txHash) => {
          console.log('Batch orders executed successfully:', txHash);
          alert(`Batch orders executed! Transaction: ${txHash}`);
        },
        onError: (error) => {
          console.error('Error executing batch orders:', error);
          alert(`Error: ${error.message}`);
        },
      });
    } catch (error) {
      console.error('Error in handleBatchOrders:', error);
    }
  };

  return (
    <div className='space-y-6'>
      <div className='flex items-center justify-between gap-4'>
        <OrderStatisticsModal />
        <Button
          onClick={handleBatchOrders}
          disabled={isBatching}
          variant='default'
        >
          {isBatching ? (
            <>
              <Loader2 className='mr-2 h-4 w-4 animate-spin' />
              Processing Batch...
            </>
          ) : (
            'Execute Batch Orders'
          )}
        </Button>
      </div>

      <div className='flex items-center justify-between'>
        <h2 className='text-xl font-semibold'>Token Balances</h2>
        <Badge variant='secondary'>CIP-113 Assets</Badge>
      </div>

      {isLoading ? (
        <div className='grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3'>
          {[...Array(3)].map((_, i) => (
            <Card key={i} className='animate-pulse'>
              <CardHeader>
                <div className='bg-muted h-4 w-3/4 rounded'></div>
              </CardHeader>
              <CardContent>
                <div className='bg-muted h-8 w-1/2 rounded'></div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : cip113Balance ? (
        <div className='grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3'>
          {Object.keys(cip113Balance)
            .filter((a) => {
              return a != 'lovelace';
            })
            .map((asset) => (
              <SingleAssetCard
                key={asset}
                asset={{
                  unit: asset,
                  quantity: cip113Balance[asset],
                }}
              />
            ))}
        </div>
      ) : (
        <Card className='py-12 text-center'>
          <CardContent>
            <Wallet className='text-muted-foreground mx-auto mb-4 h-12 w-12' />
            <h3 className='mb-2 text-lg font-medium'>No Assets Found</h3>
            <p className='text-muted-foreground mb-6'>
              Your CIP-113 address doesn&apos;t have any assets yet.
            </p>
            <Button
              disabled={isSending}
              onClick={() =>
                sendCip113Token({
                  toAddress:
                    'addr_test1qrje0mhz8wxjd8jd7hm74wgdajvjf0ztsyupfjshyu9u27u3mgp06jleumxth33pkgzduhgme2jq6wvlnmplu3usedzsv9vgsd',
                  assetName: 'realUSDC',
                })
              }
            >
              {isSending ? 'Sending...' : 'Test Send Token'}
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default Dashboard;
