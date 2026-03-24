'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useFetchAssetInfo } from '@/hooks/use-mesh';
import { Asset } from '@meshsdk/core';

interface TokenCardProps {
  asset: Asset;
}

function TokenCard({ asset }: TokenCardProps) {
  const { data: assetInfo, isLoading } = useFetchAssetInfo(asset.unit);

  const formatQuantity = (quantity: string, unit: string) => {
    if (unit === 'lovelace') {
      return (Number(quantity) / 1_000_000).toFixed(2);
    }
    return quantity;
  };

  const getTokenName = () => {
    if (asset.unit === 'lovelace') return 'ADA';
    if (assetInfo?.name) return assetInfo.name;
    return asset.unit.slice(0, 8);
  };

  const getTokenSymbol = () => {
    if (asset.unit === 'lovelace') return 'ADA';
    if (assetInfo?.ticker) return assetInfo.ticker;
    return 'TOKEN';
  };

  if (isLoading) {
    return (
      <Card className='animate-pulse'>
        <CardHeader className='pb-3'>
          <div className='h-4 bg-muted rounded w-3/4'></div>
        </CardHeader>
        <CardContent>
          <div className='space-y-2'>
            <div className='h-8 bg-muted rounded w-1/2'></div>
            <div className='h-3 bg-muted rounded w-1/3'></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className='transition-shadow hover:shadow-md'>
      <CardHeader className='pb-3'>
        <CardTitle className='text-sm font-medium flex items-center gap-2'>
          {assetInfo?.logo && (
            <img
              src={assetInfo.logo}
              alt={getTokenName()}
              className='w-5 h-5 rounded-full'
            />
          )}
          {getTokenName()}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className='space-y-2'>
          <p className='text-2xl font-bold'>
            {formatQuantity(asset.quantity, asset.unit)}
          </p>
          <p className='text-xs text-muted-foreground'>
            {getTokenSymbol()}
          </p>
          {assetInfo?.description && (
            <p className='text-xs text-muted-foreground line-clamp-2'>
              {assetInfo.description}
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export default TokenCard;