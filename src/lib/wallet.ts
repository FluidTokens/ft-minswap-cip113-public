
import { maestroNetwork } from '@/config/mesh';
import { WalletName } from '@/shared/wallet';
import { BrowserWallet, deserializeAddress, serializePlutusScript, } from '@meshsdk/core';
import { getCip113Script } from '@/config/contract';

export const getInstalledWallets = () => {
  return BrowserWallet.getInstalledWallets()
}

export const enableWallet = async (walletName: WalletName) => {
  try {
    // Check if the wallet is already enabled
    const existingWallet = getInstalledWallets().find(
      (wallet) => wallet.id === walletName
    );
    if (!existingWallet) {
      return null;
    }

    const walletApi = await BrowserWallet.enable(walletName);
    if (!walletApi) {
      throw new Error(`Failed to enable wallet: ${walletName}`);
    }

    return walletApi;
  } catch (error) {
    console.error('Error enabling wallet:', error);
    throw error;
  }
};


export const getCollateral = async (
  wallet: BrowserWallet,
  userAddress: string
) => {
  const utxos = await wallet.getUtxos();
  const collateralUtxos = await wallet.getCollateral();

  let collateral;
  if (!collateralUtxos[0]) {
    // Get random utxos with unit "" > 5e6
    const utxo = utxos.find((u) => {
      const isMyOutput = u.output.address == userAddress;
      if (!isMyOutput) return false;
      const utxo = u.output.amount.find((a) => {
        return a.unit === 'lovelace' && Number(a.quantity) >= 10000000;
      });
      return utxo;
    });

    if (utxo) {
      collateral = {
        txHash: utxo.input.txHash,
        outputIndex: utxo.input.outputIndex,
      };
    } else {
      throw new Error('Missing collateral');
    }
  } else {
    collateral = {
      txHash: collateralUtxos[0].input.txHash,
      outputIndex: collateralUtxos[0].input.outputIndex,
    };
  }
  return collateral;
};

export function getCip113Address(address: string) {
  try {
    const { pubKeyHash } = deserializeAddress(address);

    const { scriptCbor } = getCip113Script();

    const smartAddress = serializePlutusScript(
      { code: scriptCbor, version: 'V3' },
      pubKeyHash,
      maestroNetwork == 'Preview' ? 0 : 1
    ).address;

    return {
      address: smartAddress,
    };
  } catch (error) {
    console.error('Error in getCip113Address:', error);
    throw error;
  }
}