import { MaestroProvider, MaestroSupportedNetworks, deserializeDatum } from '@meshsdk/core';
import { getPoolData, getAuthenData } from '@/config/validators';
import { maestroKey, maestroNetwork } from '@/config/mesh';

export interface PoolReserves {
  adaReserve: bigint;
  tokenReserve: bigint;
  totalLiquidity: bigint;
  tokenPolicyId: string;
  tokenAssetName: string;
}

/**
 * Fetch pool reserves from blockchain
 */
export async function getPoolReserves(): Promise<PoolReserves> {
  const blockchainProvider = new MaestroProvider({
    network: maestroNetwork as MaestroSupportedNetworks,
    apiKey: maestroKey,
  });

  const { authenPolicyId } = getAuthenData();
  const { poolValidatorAddress } = getPoolData(authenPolicyId);

  // Fetch pool UTXOs
  const poolUtxos = await blockchainProvider.fetchAddressUTxOs(poolValidatorAddress);
  const poolUtxo = poolUtxos[0];

  if (!poolUtxo || !poolUtxo.output.plutusData) {
    throw new Error('Pool UTXO not found or has no datum');
  }

  // Parse pool datum
  const poolDatum = deserializeDatum(poolUtxo.output.plutusData);
  const tokenBAsset = poolDatum.fields[2];
  const totalLiquidity = BigInt(poolDatum.fields[3].int);
  const adaReserve = BigInt(poolDatum.fields[4].int);
  const tokenReserve = BigInt(poolDatum.fields[5].int);

  return {
    adaReserve,
    tokenReserve,
    totalLiquidity,
    tokenPolicyId: tokenBAsset.fields[0].bytes,
    tokenAssetName: tokenBAsset.fields[1].bytes,
  };
}

/**
 * Calculate swap output using constant product formula
 * For ADA->Token: output = (tokenReserve * adaInput) / (adaReserve + adaInput)
 * For Token->ADA: output = (adaReserve * tokenInput) / (tokenReserve + tokenInput)
 */
export function calculateSwapOutput(
  inputAmount: bigint,
  inputReserve: bigint,
  outputReserve: bigint,
  feeNumerator: bigint = BigInt(25), // 0.25% fee
  feeDenominator: bigint = BigInt(10000)
): bigint {
  // Apply fee to input amount
  const inputAmountAfterFee = (inputAmount * (feeDenominator - feeNumerator)) / feeDenominator;

  // Constant product formula: (x * y = k)
  // output = (outputReserve * inputAmountAfterFee) / (inputReserve + inputAmountAfterFee)
  const numerator = outputReserve * inputAmountAfterFee;
  const denominator = inputReserve + inputAmountAfterFee;

  return numerator / denominator;
}

/**
 * Calculate ADA to Token swap
 */
export async function calculateAdaToTokenSwap(adaInput: bigint): Promise<bigint> {
  const reserves = await getPoolReserves();
  return calculateSwapOutput(adaInput, reserves.adaReserve, reserves.tokenReserve);
}

/**
 * Calculate Token to ADA swap
 */
export async function calculateTokenToAdaSwap(tokenInput: bigint): Promise<bigint> {
  const reserves = await getPoolReserves();
  return calculateSwapOutput(tokenInput, reserves.tokenReserve, reserves.adaReserve);
}

/**
 * Calculate price impact percentage
 */
export function calculatePriceImpact(
  inputAmount: bigint,
  inputReserve: bigint,
  outputReserve: bigint
): number {
  const spotPrice = Number(outputReserve) / Number(inputReserve);
  const executionPrice = Number(calculateSwapOutput(inputAmount, inputReserve, outputReserve)) / Number(inputAmount);

  return Math.abs((executionPrice - spotPrice) / spotPrice) * 100;
}

/**
 * Get current token price in ADA
 */
export async function getCurrentTokenPrice(): Promise<number> {
  const reserves = await getPoolReserves();
  return Number(reserves.adaReserve) / Number(reserves.tokenReserve);
}

/**
 * Calculate minimum output with slippage protection
 */
export function calculateMinimumOutput(expectedOutput: bigint, slippagePercentage: number): bigint {
  const slippageFactor = BigInt(Math.floor((100 - slippagePercentage) * 100));
  return (expectedOutput * slippageFactor) / BigInt(10000);
}

/**
 * Calculate required input for desired output (reverse calculation)
 * For ADA->Token: inputRequired = (adaReserve * tokenOutput) / (tokenReserve - tokenOutput)
 * For Token->ADA: inputRequired = (tokenReserve * adaOutput) / (adaReserve - adaOutput)
 */
export function calculateRequiredInput(
  desiredOutput: bigint,
  inputReserve: bigint,
  outputReserve: bigint,
  feeNumerator: bigint = BigInt(25), // 0.25% fee
  feeDenominator: bigint = BigInt(10000)
): bigint {
  // Reverse constant product formula
  // input = (inputReserve * desiredOutput) / (outputReserve - desiredOutput)
  const numerator = inputReserve * desiredOutput;
  const denominator = outputReserve - desiredOutput;

  if (denominator <= 0) {
    throw new Error('Desired output exceeds available liquidity');
  }

  const inputBeforeFee = numerator / denominator;

  // Add fee back to get actual input needed
  const inputRequired = (inputBeforeFee * feeDenominator) / (feeDenominator - feeNumerator);

  return inputRequired;
}

/**
 * Calculate required ADA input for desired token output
 */
export async function calculateReverseAdaToTokenSwap(tokenOutput: bigint): Promise<bigint> {
  const reserves = await getPoolReserves();
  return calculateRequiredInput(tokenOutput, reserves.adaReserve, reserves.tokenReserve);
}

/**
 * Calculate required token input for desired ADA output
 */
export async function calculateReverseTokenToAdaSwap(adaOutput: bigint): Promise<bigint> {
  const reserves = await getPoolReserves();
  return calculateRequiredInput(adaOutput, reserves.tokenReserve, reserves.adaReserve);
}