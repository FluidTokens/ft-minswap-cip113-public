import Mesh, { getMesh } from "@/lib/mesh";
import { useWallet } from "@/store/walletStore";
import { useTransactionModal } from "@/store/transactionModalStore";
import { swapSteps } from "@/shared/transaction-steps";
import { SwapAction, Token } from "@/types/general";
import { Asset, BrowserWallet } from "@meshsdk/core";
import { useMutation, useQuery } from "@tanstack/react-query";
import { batchOrders, getOrdersStatistics } from "@/services/batcherOrders";

export const useMesh = () => {
  return getMesh();
};

// Get cip113 address
export const useCip113Address = () => {
  const { address } = useWallet();
  const mesh = getMesh();

  if (!address) return undefined;

  return mesh.getCip113Address(address);
};

// Get cip113 asset balance
export const useFetchAssetBalance = (cip113Address?: string) => {

  const mesh = getMesh();

  return useQuery({
    queryKey: ["cip113AssetBalance", cip113Address],
    queryFn: async () => {
      if (!cip113Address) return null;
      return await mesh.fetchAssetBalance(cip113Address);
    },
    enabled: !!cip113Address,
  });
};

export const useFetchAssetInfo = (assetUnit: string) => {
  const mesh = getMesh();

  return useQuery({
    queryKey: ["cip113AssetInfo", assetUnit],
    queryFn: async () => {
      return await mesh.fetchAssetInfo(assetUnit);
    },
    enabled: !!assetUnit && assetUnit !== 'lovelace',
  });
};


export const useSendCip113Token = () => {
  const mesh = getMesh();
  const { wallet } = useWallet();
  return useMutation({
    mutationFn: async ({ toAddress, assetName }: { toAddress: string; assetName: string }) => {
      if (!wallet) throw new Error('Wallet not found');
      return await mesh.sendCip113Token(toAddress, '50000', assetName, wallet);
    },

  });
};

export const useSwap = () => {
  const mesh = getMesh();
  const { wallet } = useWallet();
  const { openModal, setStep, closeModal } = useTransactionModal();

  return useMutation({
    mutationFn: async ({ tokenA, tokenB, tokenQuantity, action }: { tokenA: Token, tokenB: Token, tokenQuantity: bigint, action: SwapAction }) => {
      if (!wallet) throw new Error('Wallet not found');

      // Open modal with swap steps
      openModal(swapSteps);

      try {
        // Step 0: Creating transaction
        setStep(0);

        // Create a custom swap method that allows us to control the flow
        const result = await swapWithModal(mesh, tokenA, tokenB, tokenQuantity, wallet, action, setStep);

        // Step 2: Success
        setStep(2);

        // Auto close after 3 seconds
        setTimeout(() => {
          closeModal();
        }, 3000);

        return result;
      } catch (error: unknown) {
        // Handle different error types
        const errorMessage = (error as Error)?.message || 'Unknown error';

        if (errorMessage.includes('declined') || errorMessage.includes('rejected')) {
          setStep(4, errorMessage); // User declined
        } else if (errorMessage.includes('insufficient') || errorMessage.includes('funds')) {
          setStep(3, errorMessage); // Insufficient funds
        } else {
          setStep(5, errorMessage); // General error
        }

        throw error;
      }
    },
  });
}

// Custom swap function that allows us to control the modal steps
async function swapWithModal(
  mesh: Mesh,
  tokenA: Token,
  tokenB: Token,
  tokenQuantity: bigint,
  wallet: BrowserWallet,
  action: SwapAction,
  setStep: (step: number) => void
) {
  // Call the mesh swap but we'll need to modify it to return the unsigned tx first
  // For now, let's simulate the steps

  // Simulate building transaction
  await new Promise(resolve => setTimeout(resolve, 1000));

  // Step 1: Awaiting signature
  setStep(1);

  // Now call the actual swap which will trigger wallet signature
  const result = await mesh.swap(tokenA, tokenB, tokenQuantity, wallet, action);

  return result;
}

export const useBatchOrders = () => {

  return useMutation({
    mutationFn: async () => {
      //return await batchOrders();
      return fetch('/api/batch-orders', {
        method: 'POST'
      })
    },
  });
};

export const useOrdersStatistics = () => {
  return useQuery({
    queryKey: ["ordersStatistics"],
    queryFn: async () => {
      return await getOrdersStatistics();
    },
    refetchInterval: 30000, // Refetch every 30 seconds
  });
};
