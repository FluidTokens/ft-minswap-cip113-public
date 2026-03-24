'use client';

import { Token } from '@/types/general';
import React, { useState } from 'react';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ChevronDown } from 'lucide-react';
import { tokens } from '@/shared/tokens';
import { useWallet } from '@/store/walletStore';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';

type Props = {
  selectedToken?: Token;
  onTokenChange?: (token: Token) => void;
  disabled?: boolean;
  disabledToken?: Token[];
};

function TokenPickerModal({
  selectedToken,
  onTokenChange,
  disabled,
  disabledToken,
}: Props) {
  // Get the network from the wallet store
  const { network } = useWallet();

  // State for the search input and modal open state
  const [tokenSearch, setTokenSearch] = useState<string>('');
  const [isOpen, setIsOpen] = useState(false);

  // Filter tokens based on the search input
  const availableToken = tokens[network];
  const filteredTokens = availableToken.filter(
    (token) =>
      token.name.toLowerCase().includes(tokenSearch.toLowerCase()) ||
      token.ticker.toLowerCase().includes(tokenSearch.toLowerCase())
  );

  const handleTokenSelect = (token: Token) => {
    onTokenChange?.(token);
    setIsOpen(false);
    setTokenSearch(''); // Reset search when closing
  };

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open);
    if (!open) {
      setTokenSearch(''); // Reset search when closing
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button
          disabled={disabled}
          variant={'secondary'}
          className='flex h-max w-max justify-between gap-2 !px-2'
        >
          {selectedToken ? (
            <div className='flex items-center space-x-2'>
              <img
                src={selectedToken.icon}
                alt={`${selectedToken.name} icon`}
                className='h-7 w-7 rounded-full'
              />
              <span className='font-medium'>{selectedToken.ticker}</span>
            </div>
          ) : (
            <span>Select Token</span>
          )}
          <ChevronDown className='h-4 w-4' />
        </Button>
      </DialogTrigger>
      <DialogContent className='max-w-md'>
        <DialogHeader>
          <DialogTitle>Select token</DialogTitle>
          <DialogDescription>
            Choose a token from the list below to use in your transaction.
          </DialogDescription>
        </DialogHeader>

        <div>
          <Input
            placeholder='Search token...'
            className='mb-4'
            onChange={(e) => setTokenSearch(e.target.value)}
            value={tokenSearch}
            autoComplete='off'
            autoCorrect='off'
            spellCheck='false'
            inputMode='search'
            autoFocus
          />
        </div>

        <ScrollArea className='relative max-h-[400px]'>
          {/* Gradient overlay for better UX */}
          <div className='from-background pointer-events-none absolute right-0 bottom-0 left-0 z-10 flex h-12 items-end justify-center bg-gradient-to-t to-transparent' />

          <section className='flex flex-col gap-1 pb-8'>
            {filteredTokens.length === 0 ? (
              <div className='text-muted-foreground flex items-center justify-center py-8'>
                <p>No tokens found matching &quot;{tokenSearch}&quot;</p>
              </div>
            ) : (
              filteredTokens.map((token) => {
                const isSelected = selectedToken
                  ? token.assetName === selectedToken.assetName
                  : false;

                const isDisabled = disabledToken?.some(
                  (disabledToken) => disabledToken.assetName === token.assetName
                );

                return (
                  <div
                    className={cn(
                      'hover:bg-accent relative flex w-full cursor-pointer items-center justify-between rounded-lg border p-3 transition-all duration-200 ease-in-out hover:shadow-sm',
                      isSelected && 'bg-accent border-primary shadow-sm',
                      isDisabled && 'cursor-not-allowed opacity-50'
                    )}
                    key={`${token.assetName}`}
                    onClick={() => {
                      if (isDisabled) {
                        return;
                      }
                      handleTokenSelect(token);
                    }}
                    role='button'
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleTokenSelect(token);
                      }
                    }}
                  >
                    <div className='relative flex items-center space-x-3'>
                      <div className='relative'>
                        <img
                          src={token.icon}
                          alt={`${token.name} icon`}
                          className='border-border h-10 w-10 rounded-full border'
                        />

                        {/* Icona di verifica posizionata sull'immagine */}
                      </div>
                      <div className='flex flex-col'>
                        <p className='text-sm font-medium'>{token.name}</p>
                        <small className='text-muted-foreground text-xs'>
                          {token.ticker}
                        </small>
                      </div>
                    </div>

                    {isSelected && (
                      <div className='bg-primary h-2 w-2 rounded-full' />
                    )}
                  </div>
                );
              })
            )}
          </section>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}

export default TokenPickerModal;
