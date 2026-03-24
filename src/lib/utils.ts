import { BrowserWallet, MaestroProvider, stringToHex } from "@meshsdk/core";
import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// first letter uppercase
export function firstLetterUppercase(str: string): string {
  if (!str) return str;
  return str.charAt(0).toUpperCase() + str.slice(1);
}

// Truncate string
export function truncateString(str: string, length: number, middle?: boolean): string {
  if (!str || str.length <= length) return str;

  if (middle) {
    const halfLength = Math.floor(length / 2);
    return `${str.slice(0, halfLength)}...${str.slice(-halfLength)}`;
  } else {
    return `${str.slice(0, length - 3)}...`;
  }
}

export const copyToClipboard = async (text: string) => {
  try {
    await navigator.clipboard.writeText(text);

  } catch (err) {
    console.error('Failed to copy: ', err);
  }
};

// Utility per trovare UTxO con token specifico
export async function findUtxoWithToken(
  provider: MaestroProvider,
  address: string,
  assetUnit: string,
  minQuantity: bigint
) {
  const utxos = await provider.fetchAddressUTxOs(address);
  if (!utxos || utxos.length === 0) {
    throw new Error(`No UTxOs found at address: ${address}`);
  }

  const utxoWithToken = utxos.find((u) =>
    u.output.amount.some((a) => a.unit === assetUnit && BigInt(a.quantity) >= minQuantity)
  );

  if (!utxoWithToken) {
    throw new Error(`No UTxO with enough tokens found (unit: ${assetUnit}, required: ${minQuantity})`);
  }

  return utxoWithToken;
}

// Utility per creare asset unit da policy e nome
export function createAssetUnit(policyId: string, assetName: string): string {
  return policyId + stringToHex(assetName);
}

export const getCollateral = async (
  wallet: BrowserWallet,
  userAddress: string
) => {
  const utxos = await wallet.getUtxos();

  // Find UTxO with ONLY lovelace (no other tokens) and at least 10 ADA
  const utxo = utxos.find((u) => {
    const isMyOutput = u.output.address == userAddress;
    if (!isMyOutput) return false;

    // Check that UTxO contains ONLY lovelace (no other tokens)
    const hasOnlyLovelace = u.output.amount.length === 1 && u.output.amount[0].unit === 'lovelace';
    if (!hasOnlyLovelace) return false;

    // Check that it has at least 7 ADA
    const lovelaceAmount = Number(u.output.amount[0].quantity);
    return lovelaceAmount >= 10000000;
  });

  console.log('Collateral UTxO:', utxo)

  if (!utxo) {
    throw new Error('Missing collateral: no UTxO found with ONLY ADA (min 10 ADA required)');
  }

  return utxo;
};