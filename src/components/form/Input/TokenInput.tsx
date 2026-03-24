'use client';

import TokenPickerModal from '@/components/modal/TokenPickerModal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

import { SwapAction, SwapDirection, Token } from '@/types/general';
import { useEffect, useState } from 'react';

type Props = {
  selectedToken?: Token;
  onTokenChange?: (token: Token) => void;
  swapDirection: SwapDirection;
  quantity?: number;
  onQuantityChange?: (quantity: number) => void;
  disabled?: boolean;
  disabledToken?: Token[];
  action: SwapAction;
};

function TokenInput({
  swapDirection,
  selectedToken,
  onTokenChange,
  quantity = 0,
  onQuantityChange,
  disabled,
  disabledToken,
  action,
}: Props) {
  // Mantieni il valore dell'input come stringa per preservare i decimali in fase di digitazione
  const [inputValue, setInputValue] = useState<string>('');
  const [maxQuantity, setMaxQuantity] = useState<number>(0);
  const [loadingMaxQuantity, setLoadingMaxQuantity] = useState<boolean>(true);

  const handleQuantityChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;

    // Permette solo numeri e punti decimali
    if (value === '' || /^\d*\.?\d*$/.test(value)) {
      setInputValue(value);

      // Converti a numero solo se il valore è valido
      if (value === '') {
        onQuantityChange?.(0);
      } else if (value === '.') {
        // Permetti di iniziare con un punto (verrà interpretato come 0.)
        onQuantityChange?.(0);
      } else if (!value.endsWith('.')) {
        // Solo se non termina con un punto, converti a numero
        const numericValue = parseFloat(value);
        if (!isNaN(numericValue)) {
          onQuantityChange?.(numericValue);
        }
      }
    }
  };

  // Sincronizza inputValue con quantity quando quantity cambia dall'esterno
  useEffect(() => {
    if (quantity === 0) {
      setInputValue('');
    } else {
      // Mantieni i decimali fino a 6 cifre
      const formattedQuantity = parseFloat(quantity.toFixed(6));
      setInputValue(formattedQuantity.toString());
    }
  }, [quantity]);

  return (
    <div className='border-border rounded-3xl border p-4 transition-all duration-200 has-[:focus]:border-white has-[:focus]:ring-2 has-[:focus]:ring-white/20'>
      <div>
        <small className='text-muted-foreground text-sm'>
          {swapDirection === SwapDirection.FROM ? 'You pay' : 'You receive'}
        </small>
      </div>

      <div className='flex w-full items-center space-x-2'>
        <Input
          disabled={disabled}
          inputMode='decimal'
          autoCorrect='off'
          autoComplete='off'
          placeholder='0.0'
          value={inputValue}
          onChange={handleQuantityChange}
          className='!bg-background h-16 flex-1 rounded-none !border-none pl-0 !text-4xl leading-tight font-semibold !ring-0 focus:border-transparent focus:ring-0 focus-visible:border-transparent focus-visible:ring-0'
        />
        {!selectedToken?.isAda ? (
          <TokenPickerModal
            onTokenChange={onTokenChange}
            selectedToken={selectedToken}
            disabledToken={disabledToken}
          />
        ) : (
          <Button
            variant={'secondary'}
            className='flex h-max w-max justify-between gap-2 !px-4'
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
          </Button>
        )}
      </div>
    </div>
  );
}

export default TokenInput;
