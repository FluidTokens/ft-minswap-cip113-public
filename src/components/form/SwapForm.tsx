'use client';

import TokenInput from '@/components/form/Input/TokenInput';
import { Button } from '@/components/ui/button';
import { adaToken, getTokenByTicker } from '@/shared/tokens';
import { useWallet } from '@/store/walletStore';
import { SwapAction, SwapDirection, Token } from '@/types/general';
import { ArrowDown } from 'lucide-react';
import { useState, useEffect } from 'react';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useSwap } from '@/hooks/use-mesh';
import {
  calculateAdaToTokenSwap,
  calculateTokenToAdaSwap,
  calculateReverseAdaToTokenSwap,
  calculateReverseTokenToAdaSwap,
} from '@/lib/swap-calculations';
import { useDebounce } from '@/hooks/useDebounce';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
interface SwapFormState {
  fromToken?: Token;
  toToken?: Token;
  fromQuantity: number;
  toQuantity: number;
  action: SwapAction;
}

function SwapForm() {
  const { network } = useWallet();

  // Network
  const { mutate, isPending } = useSwap();

  // Form state
  const [formState, setFormState] = useState<SwapFormState>({
    fromToken: adaToken,
    toToken: getTokenByTicker('realUSDC', network),
    fromQuantity: 0,
    toQuantity: 0,
    action: SwapAction.BUY,
  });

  // Debounced values
  const debouncedFromQuantity = useDebounce(formState.fromQuantity, 500);
  const debouncedToQuantity = useDebounce(formState.toQuantity, 500);

  // Track which field was last updated to avoid loops
  const [lastUpdated, setLastUpdated] = useState<'from' | 'to' | null>(null);

  // Gestisce il cambio di azione e aggiorna i token di conseguenza
  const handleActionChange = (value: string) => {
    const newAction = value === 'sell' ? SwapAction.SELL : SwapAction.BUY;

    setFormState((prev) => {
      if (newAction === SwapAction.BUY) {
        // BUY: Pago in ADA, ricevo TOKEN
        return {
          ...prev,
          action: newAction,
          fromToken: adaToken, // Fisso ADA come token pagato
          toToken: getTokenByTicker('realUSDC', network),
          fromQuantity: 0, // Reset quantities
          toQuantity: 0,
        };
      } else {
        // SELL: Vendo TOKEN, ricevo ADA
        return {
          ...prev,
          action: newAction,
          fromToken: getTokenByTicker('realUSDC', network),
          toToken: adaToken,
          fromQuantity: 0, // Reset quantities
          toQuantity: 0,
        };
      }
    });
    setLastUpdated(null); // Reset tracking
  };

  const handleFromTokenChange = (token: Token) => {
    setFormState((prev) => ({
      ...prev,
      fromToken: token,
    }));
  };

  const handleToTokenChange = (token: Token) => {
    setFormState((prev) => ({
      ...prev,
      toToken: token,
    }));
  };

  const handleFromQuantityChange = (quantity: number) => {
    setFormState((prev) => ({
      ...prev,
      fromQuantity: quantity,
    }));
    setLastUpdated('from');
  };

  const handleToQuantityChange = (quantity: number) => {
    setFormState((prev) => ({
      ...prev,
      toQuantity: quantity,
    }));
    setLastUpdated('to');
  };

  // Effect for calculating toQuantity when fromQuantity changes
  useEffect(() => {
    if (
      lastUpdated === 'from' &&
      debouncedFromQuantity > 0 &&
      formState.fromToken &&
      formState.toToken
    ) {
      const calculateOutput = async () => {
        try {
          let outputQuantity: bigint;

          if (formState.action === SwapAction.BUY) {
            // ADA to Token
            const adaInput = BigInt(
              Math.floor(
                debouncedFromQuantity *
                  Math.pow(10, formState.fromToken!.decimals)
              )
            );
            outputQuantity = await calculateAdaToTokenSwap(adaInput);
          } else {
            // Token to ADA
            const tokenInput = BigInt(
              Math.floor(
                debouncedFromQuantity *
                  Math.pow(10, formState.fromToken!.decimals)
              )
            );
            outputQuantity = await calculateTokenToAdaSwap(tokenInput);
          }

          setFormState((prev) => ({
            ...prev,
            toQuantity:
              Number(outputQuantity) /
              Math.pow(10, formState.toToken!.decimals),
          }));
        } catch (error) {
          console.error('Error calculating swap output:', error);
        }
      };

      calculateOutput();
    } else if (lastUpdated === 'from' && debouncedFromQuantity === 0) {
      setFormState((prev) => ({ ...prev, toQuantity: 0 }));
    }
  }, [
    debouncedFromQuantity,
    formState.action,
    formState.fromToken,
    formState.toToken,
    lastUpdated,
  ]);

  // Effect for calculating fromQuantity when toQuantity changes
  useEffect(() => {
    if (
      lastUpdated === 'to' &&
      debouncedToQuantity > 0 &&
      formState.fromToken &&
      formState.toToken
    ) {
      const calculateInput = async () => {
        try {
          let inputQuantity: bigint;

          if (formState.action === SwapAction.BUY) {
            // Reverse: find ADA needed for given token output
            const tokenOutput = BigInt(
              Math.floor(
                debouncedToQuantity * Math.pow(10, formState.toToken!.decimals)
              )
            );
            inputQuantity = await calculateReverseAdaToTokenSwap(tokenOutput);
          } else {
            // Reverse: find token needed for given ADA output
            const adaOutput = BigInt(
              Math.floor(
                debouncedToQuantity * Math.pow(10, formState.toToken!.decimals)
              )
            );
            inputQuantity = await calculateReverseTokenToAdaSwap(adaOutput);
          }

          setFormState((prev) => ({
            ...prev,
            fromQuantity:
              Number(inputQuantity) /
              Math.pow(10, formState.fromToken!.decimals),
          }));
        } catch (error) {
          console.error('Error calculating reverse swap:', error);
        }
      };

      calculateInput();
    } else if (lastUpdated === 'to' && debouncedToQuantity === 0) {
      setFormState((prev) => ({ ...prev, fromQuantity: 0 }));
    }
  }, [
    debouncedToQuantity,
    formState.action,
    formState.fromToken,
    formState.toToken,
    lastUpdated,
  ]);

  // Submit
  const handleSubmit = () => {
    console.log('handleSubmit called');

    if (!formState.fromToken || !formState.toToken) {
      console.log('Missing tokens:', {
        fromToken: formState.fromToken,
        toToken: formState.toToken,
      });
      return;
    }

    console.log('Form state:', formState);
    console.log('Mutation pending:', isPending);

    const tokenQuantity = BigInt(
      formState.fromQuantity * Math.pow(10, formState.fromToken.decimals)
    );

    console.log('Calling mutate with:', {
      tokenA: formState.fromToken,
      tokenB: formState.toToken,
      tokenQuantity,
      action: formState.action,
    });

    // Call the swap mutation
    mutate({
      tokenA: formState.fromToken,
      tokenB: formState.toToken,
      tokenQuantity,
      action: formState.action,
    });
  };

  return (
    <div>
      <Tabs
        onValueChange={handleActionChange}
        defaultValue='buy'
        className='mb-2'
      >
        <TabsList className='h-10 w-full p-1'>
          <TabsTrigger value='buy' className='font-bold'>
            BUY TOKEN
          </TabsTrigger>
          <TabsTrigger value='sell' className='font-bold'>
            SELL TOKEN
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <div className='flex flex-col space-y-2'>
        <div className='relative flex flex-col space-y-2'>
          <TokenInput
            swapDirection={SwapDirection.FROM}
            selectedToken={formState.fromToken}
            onTokenChange={handleFromTokenChange}
            quantity={formState.fromQuantity}
            onQuantityChange={handleFromQuantityChange}
            disabledToken={formState.toToken ? [formState.toToken] : []}
            action={formState.action}
          />

          <Button
            variant={'secondary'}
            className='absolute top-1/2 left-1/2 z-10 h-10 w-10 -translate-x-1/2 -translate-y-1/2 rounded-full p-2'
            size={'icon'}
            type='button'
          >
            <ArrowDown className='' />
          </Button>

          <TokenInput
            swapDirection={SwapDirection.TO}
            selectedToken={formState.toToken}
            onTokenChange={handleToTokenChange}
            quantity={formState.toQuantity}
            onQuantityChange={handleToQuantityChange}
            disabledToken={formState.fromToken ? [formState.fromToken] : []}
            action={formState.action}
          />
        </div>
        <Button
          disabled={
            !formState.fromToken ||
            !formState.toToken ||
            formState.fromQuantity <= 0 ||
            formState.toQuantity <= 0
          }
          onClick={handleSubmit}
          loading={isPending}
          className='py-3 text-lg'
        >
          {formState.action === SwapAction.BUY ? 'BUY' : 'SELL'}
        </Button>
      </div>

      <div className='mt-4'>
        <Alert variant='default'>
          <AlertTitle>Attention: Fees</AlertTitle>
          <AlertDescription>
            A fee of 2.8 ADA for the batcher and 5 ADA to cover transaction
            costs will be added (the 5 ADA will be refunded if not needed).
          </AlertDescription>
        </Alert>
      </div>
    </div>
  );
}

export default SwapForm;
