'use client';
import { WalletName } from '@/shared/wallet';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { WALLET_CHROME_EXTENSION_URL, WalletList } from '@/shared/wallet';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn, firstLetterUppercase, truncateString } from '@/lib/utils';
import { useWallet } from '@/store/walletStore';
import { enableWallet } from '@/lib/wallet';
import {
  ArrowUpRight,
  ChevronRightIcon,
  LoaderCircle,
  WalletIcon,
} from 'lucide-react';
import { useState } from 'react';
import { useInstalledWallets } from '@/hooks/use-installed-wallets';

function ConnectWalletModal() {
  const {
    setWalletName,
    setLoading,
    setWallet,
    setAddress,
    wallet,
    walletName,
    loading,
    address,
  } = useWallet();

  const installedWallets = useInstalledWallets();

  const [connectingWallet, setConnectingWallet] = useState<WalletName | null>(
    null
  );
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const handleWalletConnect = async (selectedWalletName: WalletName) => {
    try {
      setConnectingWallet(selectedWalletName);
      setLoading(true);

      // Check if the wallet is already installed
      const existingWallet = installedWallets.find(
        (wallet) => wallet.id === selectedWalletName
      );

      if (!existingWallet) {
        window.open(WALLET_CHROME_EXTENSION_URL[selectedWalletName], '_blank');
        return;
      }

      // Enable the wallet
      const enabledWallet = await enableWallet(selectedWalletName);

      if (!enabledWallet) {
        console.error(`Failed to enable wallet: ${selectedWalletName}`);
        return;
      }

      // Set the wallet in the store
      setWallet(enabledWallet);
      setWalletName(selectedWalletName);

      const address = await enabledWallet.getChangeAddress();
      setAddress(address);

      // Close dialog on successful connection
      setIsDialogOpen(false);
    } catch (error) {
      console.error('Error connecting to wallet:', error);
    } finally {
      setLoading(false);
      setConnectingWallet(null);
    }
  };

  return (
    <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
      <DialogTrigger asChild>
        <Button
          data-slot='connect-wallet-button'
          disabled={loading}
          className='w-max font-medium'
        >
          {!loading ? (
            walletName ? (
              <img
                src={installedWallets.find((w) => w.id === walletName)?.icon}
                alt={`${walletName} icon`}
                className='mr-1 inline-block h-6 w-6'
                data-slot='wallet-icon'
              />
            ) : (
              <WalletIcon className='h-6 w-6' />
            )
          ) : (
            <LoaderCircle className='h-6 w-6 animate-spin' />
          )}
          <div className='hidden md:inline'>
            {walletName && wallet && address ? (
              <div className='flex flex-col justify-start space-y-0 text-left'>
                <small className='text-xs'>
                  {truncateString(address, 10, true)}
                </small>
              </div>
            ) : (
              'CONNECT'
            )}
          </div>
        </Button>
      </DialogTrigger>

      <DialogContent className='sm:max-w-md'>
        <DialogHeader>
          <DialogTitle className='flex items-center gap-2'>
            <WalletIcon className='h-5 w-5' />
            Connect Your Wallet
          </DialogTitle>
          <DialogDescription>
            Choose a wallet to connect and interact with the application.
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className='relative max-h-[400px]'>
          <div className='from-background pointer-events-none absolute right-0 bottom-0 left-0 z-10 flex h-24 items-center justify-center bg-gradient-to-t to-transparent' />
          <div className='flex flex-col gap-3 pb-16'>
            {WalletList.map((walletItem) => {
              const isConnecting = connectingWallet === walletItem.name;
              const isCurrentWallet = walletName === walletItem.name;
              const isInstalled = installedWallets.some(
                (w) => w.id === walletItem.name
              );

              return (
                <Button
                  key={walletItem.name}
                  className='flex w-full justify-between'
                  variant={'outline'}
                  data-slot='connect-wallet-button'
                  onClick={() => handleWalletConnect(walletItem.name)}
                  disabled={loading}
                >
                  <div className='flex items-center'>
                    <img
                      src={walletItem.image}
                      alt={`${walletItem.name} icon`}
                      className='mr-4 h-8 w-8 rounded-md'
                    />
                    <div className='flex items-center justify-between'>
                      <span className='text-base font-medium'>
                        {firstLetterUppercase(walletItem.name)}
                      </span>
                    </div>
                  </div>
                  <div className='flex items-center gap-2'>
                    {' '}
                    <span
                      className={cn(
                        'text-muted-foreground text-xs',
                        isCurrentWallet &&
                          'rounded-full bg-green-300/20 px-2 py-1 text-xs text-green-400'
                      )}
                    >
                      {isCurrentWallet
                        ? 'Connected'
                        : !isInstalled
                          ? 'Not installed'
                          : ''}
                    </span>
                    <div className='flex items-center gap-2'>
                      {isConnecting ? (
                        <LoaderCircle className='h-4 w-4 animate-spin' />
                      ) : !isInstalled ? (
                        <ArrowUpRight className='h-4 w-4' />
                      ) : (
                        <ChevronRightIcon className='h-4 w-4' />
                      )}
                    </div>
                  </div>
                </Button>
              );
            })}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}

export default ConnectWalletModal;
