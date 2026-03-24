import { useFetchAssetInfo } from '@/hooks/use-mesh';
import { Asset, AssetMetadata } from '@meshsdk/core';
import React from 'react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { ExternalLink, Coins, Hash, TrendingUp } from 'lucide-react';

type Props = {
  asset: Asset;
};

function SingleAssetCard({ asset }: Props) {
  const {
    data,
    isLoading,
    error,
  }: {
    data: AssetMetadata | undefined;
    isLoading: boolean;
    error: Error | null;
  } = useFetchAssetInfo(asset.unit);

  if (isLoading) {
    return (
      <Card className='w-full max-w-md'>
        <CardContent className='p-6'>
          <div className='animate-pulse'>
            <div className='mb-2 h-4 w-3/4 rounded bg-gray-200'></div>
            <div className='h-4 w-1/2 rounded bg-gray-200'></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error || !data) {
    return (
      <Card className='w-full max-w-md border-red-200'>
        <CardContent className='p-6 text-center'>
          <p className='text-red-600'>
            Errore nel caricamento delle informazioni asset
          </p>
        </CardContent>
      </Card>
    );
  }

  const formatQuantity = (quantity: string, decimals?: string) => {
    if (!decimals || decimals === '0') return quantity;
    const divisor = Math.pow(10, parseInt(decimals));
    const formatted = (parseInt(quantity) / divisor).toLocaleString();
    return formatted;
  };

  const formatTotalSupply = (totalSupply: string, decimals?: string) => {
    if (!decimals || decimals === '0') return totalSupply;
    const divisor = Math.pow(10, parseInt(decimals));
    const formatted = (parseInt(totalSupply) / divisor).toLocaleString();
    return formatted;
  };

  return (
    <Card className='w-full max-w-md transition-shadow hover:shadow-lg'>
      <CardHeader className='pb-3'>
        <div className='flex items-start justify-between'>
          <div className='flex items-center gap-3'>
            {data.metadata?.logo && (
              <img
                src={data.metadata.logo}
                alt={data?.name || 'Asset logo'}
                className='h-12 w-12 rounded-full object-cover'
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
            )}
            <div>
              <CardTitle className='text-xl'>
                {data.asset_name_ascii || 'Unknown Asset'}
              </CardTitle>
              <CardDescription>
                {data.metadata?.ticker && (
                  <Badge variant='secondary' className='mt-1'>
                    {data.metadata.ticker}
                  </Badge>
                )}
              </CardDescription>
            </div>
          </div>
        </div>

        {data.metadata?.description && (
          <p className='text-muted-foreground mt-2 text-sm'>
            {data.metadata.description}
          </p>
        )}
      </CardHeader>

      <CardContent className='space-y-4'>
        {/* Quantity */}
        <div className='flex items-center gap-2 rounded-lg border p-3'>
          <Coins className='h-5 w-5 text-white' />
          <div>
            <p className='text-muted-foreground text-sm font-medium'>
              Quantità Posseduta
            </p>
            <p className='text-lg font-bold text-white'>
              {formatQuantity(asset.quantity, data.metadata?.decimals)}
              {data.metadata?.ticker && ` ${data.metadata.ticker}`}
            </p>
          </div>
        </div>

        <Separator />

        {/* Asset Info */}
        <div className='space-y-3'>
          {data.totalSupply && (
            <div className='flex items-center justify-between'>
              <div className='flex items-center gap-2'>
                <TrendingUp className='text-muted-foreground h-4 w-4' />
                <span className='text-sm font-medium'>Total Supply:</span>
              </div>
              <span className='font-mono text-sm'>
                {formatTotalSupply(data.totalSupply, data.metadata?.decimals)}
              </span>
            </div>
          )}

          {data.fingerprint && (
            <div className='flex items-center justify-between'>
              <div className='flex items-center gap-2'>
                <Hash className='text-muted-foreground h-4 w-4' />
                <span className='text-sm font-medium'>Fingerprint:</span>
              </div>
              <span className='text-muted-foreground font-mono text-sm'>
                {data.fingerprint.slice(0, 12)}...
              </span>
            </div>
          )}

          {data.mintCount && (
            <div className='flex items-center justify-between'>
              <span className='text-sm font-medium'>Mint Count:</span>
              <Badge variant='outline'>{data.mintCount}</Badge>
            </div>
          )}
        </div>

        {data.metadata?.website && (
          <div className='pt-2'>
            <a
              href={data.metadata.website}
              target='_blank'
              rel='noopener noreferrer'
              className='inline-flex items-center gap-2 text-sm text-blue-600 transition-colors hover:text-blue-800'
            >
              <ExternalLink className='h-4 w-4' />
              Visita il sito web
            </a>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default SingleAssetCard;
