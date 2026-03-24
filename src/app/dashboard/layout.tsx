'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useCip113Address } from '@/hooks/use-mesh';
import { useWallet } from '@/store/walletStore';
import { Copy, Wallet, CreditCard } from 'lucide-react';
import { toast } from 'sonner';

export default function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { address } = useWallet();
  const addresses = useCip113Address();

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} copied to clipboard`);
  };

  const truncateAddress = (addr: string, chars = 10) => {
    return `${addr.slice(0, chars)}...${addr.slice(-chars)}`;
  };

  return (
    <div className='space-y-8'>
      {/* Hero Section with Addresses */}
      <div className='grid grid-cols-1 gap-4 md:grid-cols-2'>
        {/* Standard Address */}
        <Card className=''>
          <CardHeader className=''>
            <CardTitle className='flex items-center gap-2 text-sm font-medium'>
              <CreditCard className='h-4 w-4' />
              Wallet Address
            </CardTitle>
          </CardHeader>
          <CardContent>
            {address ? (
              <div className='space-y-2'>
                <div className='flex items-center gap-2'>
                  <code className='bg-muted flex-1 rounded px-2 py-1 text-xs'>
                    {truncateAddress(address)}
                  </code>
                  <Button
                    variant='ghost'
                    size='sm'
                    onClick={() => copyToClipboard(address, 'Standard address')}
                  >
                    <Copy className='h-3 w-3' />
                  </Button>
                </div>
                <Badge variant='secondary' className='text-xs'>
                  Connected
                </Badge>
              </div>
            ) : (
              <p className='text-muted-foreground text-sm'>
                No wallet connected
              </p>
            )}
          </CardContent>
        </Card>

        {/* CIP-113 Address */}
        <Card className=''>
          <CardHeader className=''>
            <CardTitle className='flex items-center gap-2 text-sm font-medium'>
              <Wallet className='h-4 w-4' />
              CIP-113 Address
            </CardTitle>
          </CardHeader>
          <CardContent>
            {addresses?.address ? (
              <div className='space-y-2'>
                <div className='flex items-center gap-2'>
                  <code className='bg-muted flex-1 rounded px-2 py-1 text-xs'>
                    {truncateAddress(addresses.address)}
                  </code>
                  <Button
                    variant='ghost'
                    size='sm'
                    onClick={() =>
                      copyToClipboard(addresses.address, 'CIP-113 address')
                    }
                  >
                    <Copy className='h-3 w-3' />
                  </Button>
                </div>
                <Badge variant='outline' className='text-xs'>
                  Smart Contract
                </Badge>
              </div>
            ) : (
              <p className='text-muted-foreground text-sm'>
                Connect wallet to generate
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Page Content */}
      {children}
    </div>
  );
}
