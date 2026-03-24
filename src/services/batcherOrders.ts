// services/batchOrders.ts
import {
  deserializeDatum,
  MaestroProvider,
  mConStr0,
  mConStr1,
  SLOT_CONFIG_NETWORK,
  unixTimeToEnclosingSlot,
  MaestroSupportedNetworks,
  MeshTxBuilder,
  BrowserWallet,
  deserializeAddress,
  serializeAddressObj,
  OfflineFetcher,

} from '@meshsdk/core';

import {
  getOrderValidatorScript,
  getPoolData,
  getPoolBatchingValidatorScript,
  getAuthenData,
} from '@/config/validators';
import { getCip113Script } from '@/config/contract';

import { maestroKey, maestroNetwork } from '@/config/mesh';
import { getCollateral } from '@/lib/utils';


export interface OrderStatistics {
  totalOrders: number;
  buyOrders: number;
  sellOrders: number;
  orders: OrderInfo[];
  totalAdaVolume: bigint;
  totalTokenVolume: bigint;
  avgOrderSize: number;
}

export interface OrderInfo {
  txHash: string;
  outputIndex: number;
  orderType: 'BUY' | 'SELL';
  adaAmount: bigint;
  expectedTokenAmount: bigint;
  batcherFee: bigint;
  userPkh: string;
  timestamp?: number;
}

export interface BatchOrderSuccess {
  success: true;
  txHash: string;
  outputIndex: number;
  submittedTxHash: string;
}

export interface BatchOrderError {
  success: false;
  txHash: string;
  outputIndex: number;
  error: string;
  errorDetails?: unknown;
}

export type BatchOrderResult = BatchOrderSuccess | BatchOrderError;

export interface BatchAllOrdersResponse {
  totalOrders: number;
  successfulOrders: BatchOrderSuccess[];
  failedOrders: BatchOrderError[];
  successCount: number;
  failureCount: number;
}

/**
 * Analizza gli ordini pending e ritorna statistiche dettagliate
 */
export async function getOrdersStatistics(): Promise<OrderStatistics> {
  // Initialize the Mesh class with the MaestroProvider
  const blockchainProvider = new MaestroProvider({
    network: maestroNetwork as MaestroSupportedNetworks,
    apiKey: maestroKey,
  });

  // Get order validator address
  const { scriptAddress: orderValidatorAddress } = getOrderValidatorScript();

  // Fetch all order UTxOs
  const orderUtxos = await blockchainProvider.fetchAddressUTxOs(orderValidatorAddress);

  if (!orderUtxos || orderUtxos.length === 0) {
    return {
      totalOrders: 0,
      buyOrders: 0,
      sellOrders: 0,
      orders: [],
      totalAdaVolume: BigInt(0),
      totalTokenVolume: BigInt(0),
      avgOrderSize: 0,
    };
  }

  // Get pool data for calculations
  const { authenPolicyId } = getAuthenData();
  const { poolValidatorAddress } = getPoolData(authenPolicyId);
  const poolUtxos = await blockchainProvider.fetchAddressUTxOs(poolValidatorAddress);

  if (!poolUtxos || poolUtxos.length === 0) {
    throw new Error('No pool UTxO found');
  }

  const poolUtxo = poolUtxos[0];
  if (!poolUtxo.output.plutusData) throw new Error('No datum in pool utxo');

  // Parse pool datum to get reserves
  const poolDatum = deserializeDatum(poolUtxo.output.plutusData);
  const adaReserve = BigInt(poolDatum.fields[4].int);
  const tokenBReserve = BigInt(poolDatum.fields[5].int);
  const tokenBAsset = poolDatum.fields[2];

  const orders: OrderInfo[] = [];
  let buyOrdersCount = 0;
  let sellOrdersCount = 0;
  let totalAdaVolume = BigInt(0);
  let totalTokenVolume = BigInt(0);

  const usedBatcherFee = BigInt(2.8e6);

  // Analyze each order
  for (const orderUtxo of orderUtxos) {
    try {
      // Get lovelace amount in the order
      const orderLovelaceAmount = BigInt(
        orderUtxo.output.amount.find((a) => a.unit === 'lovelace')?.quantity ?? 0
      );

      // Check if order contains tokens (would be a SELL order)
      const tokenBUnit = tokenBAsset.fields[0].bytes + tokenBAsset.fields[1].bytes;
      const tokenInOrder = orderUtxo.output.amount.find(
        (a) => a.unit === tokenBUnit
      );

      let orderType: 'BUY' | 'SELL';
      let adaAmount: bigint;
      let expectedTokenAmount: bigint;

      if (tokenInOrder) {
        // SELL order: user is selling tokens for ADA
        orderType = 'SELL';
        const tokenAmount = BigInt(tokenInOrder.quantity);
        // Calculate expected ADA output using constant product formula
        // output = (adaReserve * tokenInput) / (tokenReserve + tokenInput)
        expectedTokenAmount = (adaReserve * tokenAmount) / (tokenBReserve + tokenAmount);
        adaAmount = orderLovelaceAmount; // This is just for fees/minimum
        totalTokenVolume += tokenAmount;
        sellOrdersCount++;
      } else {
        // BUY order: user is buying tokens with ADA
        orderType = 'BUY';
        adaAmount = orderLovelaceAmount - usedBatcherFee;
        // Calculate expected token output using constant product formula
        // output = (tokenReserve * adaInput) / (adaReserve + adaInput)
        expectedTokenAmount = (tokenBReserve * adaAmount) / (adaReserve + adaAmount);
        totalAdaVolume += adaAmount;
        buyOrdersCount++;
      }

      // Parse datum to get user PKH (if available)
      let userPkh = '';
      if (orderUtxo.output.plutusData) {
        try {
          const orderDatum = deserializeDatum(orderUtxo.output.plutusData);
          // fields[0] typically contains the user's PKH
          if (orderDatum.fields && orderDatum.fields[0]) {
            userPkh = orderDatum.fields[0].bytes || '';
          }
        } catch (e) {
          console.warn('Could not parse order datum:', e);
        }
      }

      orders.push({
        txHash: orderUtxo.input.txHash,
        outputIndex: orderUtxo.input.outputIndex,
        orderType,
        adaAmount,
        expectedTokenAmount,
        batcherFee: usedBatcherFee,
        userPkh,
      });
    } catch (error) {
      console.error('Error analyzing order:', error);
      // Continue with next order
    }
  }

  const avgOrderSize = orders.length > 0
    ? Number(totalAdaVolume) / buyOrdersCount || 0
    : 0;

  return {
    totalOrders: orders.length,
    buyOrders: buyOrdersCount,
    sellOrders: sellOrdersCount,
    orders,
    totalAdaVolume,
    totalTokenVolume,
    avgOrderSize,
  };
}

/**
 * Batch degli ordini pending
 */
export async function batchOrders(): Promise<string> {
  // Init wallet
  const wallet = await BrowserWallet.enable('eternl');

  // Get from wallet info
  const walletAddress = await wallet.getChangeAddress();
  const utxos = await wallet.getUtxos();
  const { pubKeyHash } = deserializeAddress(walletAddress);
  //const collateral = await getCollateral(wallet, walletAddress);
  const collateral = await getCollateral(wallet, walletAddress)
  // fields[0] contiene il PKH dell'utente nel datum dell'ordine

  // Initialize the Mesh class with the MaestroProvider
  const blockchainProvider = new MaestroProvider({
    network: maestroNetwork as MaestroSupportedNetworks,
    apiKey: maestroKey,
  });

  const txBuilder = new MeshTxBuilder({
    fetcher: blockchainProvider,
    verbose: true,
    evaluator: blockchainProvider
  });

  // ---- Scripts / Addresses ----
  const {
    script: orderValidatorScript,
    scriptAddress: orderValidatorAddress,
    rewardAddress: orderValidatorRewardAddress,
    hash: orderValidatorScriptHash,
  } = getOrderValidatorScript();

  const { authenAddress, authenPolicyId } = getAuthenData();
  const {
    poolValidatorScript,
    poolValidatorAddress,
    poolValidatorRewardAddress,
    poolStakeCredentialHash,
  } = getPoolData(authenPolicyId);
  const {
    script: poolBatchingValidatorScript,
    hash: poolBatchingValidatorHash,
    rewardAddress: poolBatchingValidatorRewardAddress,
  } = getPoolBatchingValidatorScript();
  const {
    scriptCbor: cip113ValidatorScript,
    rewardAddress: cip113RewardAddress,
  } = getCip113Script();

  // ---- Reference Scripts ----
  // pool batching ref script
  const poolBatchingScriptTxHash = "85e83c7cab230207f913245a43c9c25efaa9124a69e6116cb2bb6d966364ab2a";
  const poolBatchingScriptTxIndex = 0;
  // pool ref script
  const poolScriptTxHash = "7f3ae62c327604df8689f53ba4079f4c42e5c5dc8754c2dd27172d1d124f7f4b";
  const poolScriptTxIndex = 0;
  // order ref script
  const orderScriptTxHash = "c5291bac8918c4067783388da62e1d68c8fb8cd75fe50dc71a74bcb8e3caae7b";
  const orderScriptTxIndex = 0;

  // ---- Fetch UTxOs ----
  const poolUtxos =
    await blockchainProvider.fetchAddressUTxOs(poolValidatorAddress);
  const orderUtxos = await blockchainProvider.fetchAddressUTxOs(
    orderValidatorAddress
  );
  const globalSettingsUtxos =
    await blockchainProvider.fetchAddressUTxOs(authenAddress);

  const poolUtxo = poolUtxos[0];
  const orderUtxo = orderUtxos[orderUtxos.length - 1]; // ultima order
  const globalSettingsUtxo = globalSettingsUtxos[0];

  if (!poolUtxo) throw new Error('Pool utxo not found!');
  if (!orderUtxo) throw new Error('Order utxo not found!');
  if (!globalSettingsUtxo) throw new Error('Global settings utxo not found!');


  // ---- Parse Pool Datum ----
  if (!poolUtxo.output.plutusData) throw new Error('No datum in pool utxo');
  const poolDatumOld = deserializeDatum(poolUtxo.output.plutusData);

  const tokenAAsset = poolDatumOld.fields[1];
  const tokenBAsset = poolDatumOld.fields[2];
  const AdaTotalLiquidity = poolDatumOld.fields[3].int;
  const adaReserve = poolDatumOld.fields[4].int;
  const tokenBReserve = poolDatumOld.fields[5].int;

  // ---- Find LP asset directly from pool UTXO ----
  // The LP asset is the one with the largest quantity (excluding lovelace)
  const lpAssetFromPool = poolUtxo.output.amount.find(
    (asset) =>
      asset.unit !== 'lovelace' &&
      asset.unit.startsWith(authenPolicyId) &&
      asset.quantity !== '1' // Auth asset has quantity "1"
  );

  if (!lpAssetFromPool) {
    throw new Error('LP asset not found in pool UTXO');
  }

  // Extract the LP asset name from the full unit
  const poolAssetLpName = lpAssetFromPool.unit.slice(authenPolicyId.length);
  const poolAssetLpQuantity = lpAssetFromPool.quantity; // Store the original LP quantity

  // Find the auth asset directly from the pool UTXO
  // The auth asset is the one with quantity "1" (excluding lovelace)
  const authAssetFromPool = poolUtxo.output.amount.find(
    (asset) =>
      asset.unit !== 'lovelace' &&
      asset.quantity === '1' &&
      asset.unit.startsWith(authenPolicyId)
  );

  if (!authAssetFromPool) {
    throw new Error('Auth asset not found in pool UTXO');
  }

  // Extract the asset name from the full unit
  const poolAuthAssetName = authAssetFromPool.unit.slice(authenPolicyId.length);

  // ---- Parse Order UTxO ----
  if (!orderUtxo.output.plutusData) throw new Error('No datum in order utxo');

  const orderDatum = deserializeDatum(orderUtxo.output.plutusData);

  // Get receiver address from order datum (fields[3])
  const orderReceiverAddr = serializeAddressObj(orderDatum.fields[3]);

  // Get order swap amount from datum (fields[6].fields[1].fields[0].int)
  const orderSwapAmount = Number(orderDatum.fields[6].fields[1].fields[0].int);

  // Lovelace dell'ordine
  const orderLovelaceAmount = Number(
    orderUtxo.output.amount.find((a: { unit: string }) => a.unit === 'lovelace')
      ?.quantity ?? 0
  );

  // ---- Fees & redeemer ----
  const usedBatcherFee = 2.8e6

  // L'asset da ricevere dalla swap è quello nel pool che non è ADA
  // Il fields[5] contiene il pool LP info, non l'asset da swappare
  // L'asset da swappare è tokenB dal pool datum (che abbiamo già)
  const orderAssetB = {
    unit: tokenBAsset.fields[0].bytes + tokenBAsset.fields[1].bytes, // policyId + assetName from pool
  };

  // Calculate the expected output amount using constant product formula WITH trading fee
  // For ADA->Token swap with fee: output = (tokenReserve * adaInput * (10000 - fee)) / (10000 * adaReserve + adaInput * (10000 - fee))
  // Use orderSwapAmount from datum (should match orderLovelaceAmount - usedBatcherFee)
  const calculate_amount_out = (
    reserve_in: bigint,
    reserve_out: bigint,
    amount_in: bigint,
    trading_fee_numerator: number,
  ) => {
    const default_fee_denominator = BigInt(10000);
    const diff = default_fee_denominator - BigInt(trading_fee_numerator);
    const in_with_fee = diff * amount_in;
    const numerator = in_with_fee * reserve_out;
    const denominator = default_fee_denominator * reserve_in + in_with_fee;
    return numerator / denominator;
  };

  const base_fee_a_numerator = 6; // 0.06% fee
  const orderAssetBAmount = calculate_amount_out(
    BigInt(adaReserve),
    BigInt(tokenBReserve),
    BigInt(orderSwapAmount), // Use orderSwapAmount from datum
    base_fee_a_numerator
  );

  const poolBatchingRedeemer = mConStr0([
    3, // batcher index (0 = Samir, 1 = Lorenzo, 2 = Samir, 3 = wallet test) 
    [usedBatcherFee],
    '00',
    mConStr1([]),
    [mConStr1([])],
  ]);

  // ---- Pool update ----

  // Use orderSwapAmount from datum, not calculated from lovelace amount
  const updatedAdaTokenSupply = BigInt(adaReserve) + BigInt(orderSwapAmount);
  const updatedTokenBReserve = BigInt(tokenBReserve) - orderAssetBAmount;

  // Ricostruisci gli asset manualmente
  const reconstructedTokenAAsset = mConStr0([
    tokenAAsset.fields[0].bytes,
    tokenAAsset.fields[1].bytes,
  ]);

  const reconstructedTokenBAsset = mConStr0([
    tokenBAsset.fields[0].bytes,
    tokenBAsset.fields[1].bytes,
  ]);

  const poolDatum = mConStr0([
    mConStr1([poolBatchingValidatorHash]),
    reconstructedTokenAAsset,
    reconstructedTokenBAsset,
    AdaTotalLiquidity,
    updatedAdaTokenSupply,
    updatedTokenBReserve,
    base_fee_a_numerator,
    6,
    mConStr1([]),
    mConStr0([]),
  ]);


  // ---- Console logs for debugging ----
  console.log('\n========== BATCH ORDER DEBUG INFO ==========');
  console.log('📋 Order Info:');
  console.log('  - Order UTxO:', orderUtxo.input.txHash, '#', orderUtxo.input.outputIndex);
  console.log('  - Order Receiver Address:', orderReceiverAddr);
  console.log('  - Order Lovelace Amount:', orderLovelaceAmount);
  console.log('  - Order Swap Amount (from datum):', orderSwapAmount);

  console.log('  - Used Batcher Fee:', usedBatcherFee);

  console.log('\n💰 Pool Reserves (OLD):');
  console.log('  - ADA Reserve:', adaReserve);
  console.log('  - Token B Reserve:', tokenBReserve);
  console.log('  - Total Liquidity:', AdaTotalLiquidity);

  console.log('\n🔄 Swap Calculation:');
  console.log('  - ADA Swap Input:', orderSwapAmount.toString());
  console.log('  - Expected Token B Output:', orderAssetBAmount.toString());
  console.log('  - Trading Fee Numerator:', base_fee_a_numerator);

  console.log('\n💰 Pool Reserves (NEW):');
  console.log('  - Updated ADA Supply:', updatedAdaTokenSupply.toString());
  console.log('  - Updated Token B Reserve:', updatedTokenBReserve.toString());

  console.log('\n🎯 Assets:');
  console.log('  - Token B Unit:', orderAssetB.unit);
  console.log('  - LP Asset Name:', poolAssetLpName);
  console.log('  - Auth Asset Name:', poolAuthAssetName);

  console.log('\n🔧 Pool Batching Redeemer:');
  console.log('  - Batcher Index: 1 (Lorenzo)');
  console.log('  - Batcher Fee:', usedBatcherFee);

  console.log('\n📜 Reference Scripts:');
  console.log('  - Pool Batching:', poolBatchingScriptTxHash, '#', poolBatchingScriptTxIndex);
  console.log('  - Pool:', poolScriptTxHash, '#', poolScriptTxIndex);
  console.log('  - Order:', orderScriptTxHash, '#', orderScriptTxIndex);

  console.log('\n👛 Wallet Info:');
  console.log('  - Wallet Address:', walletAddress);
  console.log('  - PubKeyHash:', pubKeyHash);
  console.log('  - Collateral:', collateral.input.txHash, '#', collateral.input.outputIndex);
  console.log('==========================================\n');

  // ---- Time bounds ----
  // Use a larger margin in the past to avoid slot sync issues (2 minutes back)
  const invalidBefore = unixTimeToEnclosingSlot(
    Date.now() - 2 * 60 * 1000,
    SLOT_CONFIG_NETWORK.preview
  );
  const invalidAfter = unixTimeToEnclosingSlot(
    Date.now() + 8 * 60 * 1000,
    SLOT_CONFIG_NETWORK.preview
  );

  txBuilder
    // Spend pool utxo FIRST (spend cip 113)
    .spendingPlutusScriptV3()
    .txIn(
      poolUtxo.input.txHash,
      poolUtxo.input.outputIndex,
      poolUtxo.output.amount,
      poolUtxo.output.address
    )
    .txInScript(cip113ValidatorScript)
    .spendingReferenceTxInInlineDatumPresent()
    .spendingReferenceTxInRedeemerValue("");

  console.log('Add Spend pool utxo (FIRST)');

  txBuilder
    // Spend order utxo SECOND (spend cip 113)
    .spendingPlutusScriptV3()
    .txIn(
      orderUtxo.input.txHash,
      orderUtxo.input.outputIndex,
      orderUtxo.output.amount,
      orderUtxo.output.address
    )
    .txInScript(cip113ValidatorScript)
    .spendingReferenceTxInInlineDatumPresent()
    .spendingReferenceTxInRedeemerValue("");
  console.log('Add Spend order utxo (SECOND)');

  txBuilder
    // Withdrawals
    // withdraw cip113
    .withdrawalPlutusScriptV3()
    .withdrawal(cip113RewardAddress, '0')
    .withdrawalScript(cip113ValidatorScript)
    .withdrawalRedeemerValue('');

  console.log('Add withdraw cip113');

  txBuilder
    // withdraw script on order utxo
    .withdrawalPlutusScriptV3()
    .withdrawal(orderValidatorRewardAddress, '0')
    .withdrawalTxInReference(orderScriptTxHash, orderScriptTxIndex, undefined, orderValidatorScriptHash)
    .withdrawalRedeemerValue(mConStr0([]));

  console.log('Add withdraw script on order utxo');
  txBuilder
    // withdraw script on pool utxo
    .withdrawalPlutusScriptV3()
    .withdrawal(poolValidatorRewardAddress, '0')
    .withdrawalTxInReference(poolScriptTxHash, poolScriptTxIndex, undefined, poolStakeCredentialHash)
    .withdrawalRedeemerValue(mConStr0([]));

  console.log('Add withdraw script on pool utxo');
  txBuilder
    // pool batching withdrawal
    .withdrawalPlutusScriptV3()
    .withdrawal(poolBatchingValidatorRewardAddress, '0')
    .withdrawalTxInReference(poolBatchingScriptTxHash, poolBatchingScriptTxIndex, undefined, poolBatchingValidatorHash)
    .withdrawalRedeemerValue(poolBatchingRedeemer);
  console.log('Add pool batching withdrawal');



  // Calculate remaining lovelace after swap (original lovelace - swap amount - batcher fee + minimum output)
  const orderOutputLovelace = orderLovelaceAmount - orderSwapAmount - usedBatcherFee

  console.log("orderLovelaceAmount", orderLovelaceAmount)
  console.log("orderOutputLovelace", orderOutputLovelace)
  console.log("orderSwapAmount", orderSwapAmount)

  txBuilder
    // Outputs
    .txOut(orderReceiverAddr, [
      {
        unit: 'lovelace',
        quantity: String(orderOutputLovelace),
      },
      { unit: orderAssetB.unit, quantity: String(Number(orderAssetBAmount)) },
    ])
    .txOut(poolValidatorAddress, [
      {
        unit: 'lovelace',
        quantity: String(Number(updatedAdaTokenSupply + BigInt(4_500_000))),
      },
      {
        unit: orderAssetB.unit,
        quantity: String(Number(updatedTokenBReserve)),
      },
      {
        unit: authenPolicyId + poolAssetLpName,
        quantity: String(poolAssetLpQuantity), // Use the original LP quantity from pool UTxO (MAX_INT64)
      },
      { unit: authenPolicyId + poolAuthAssetName, quantity: '1' },
    ]);
  console.log('Add Outputs');
  txBuilder.txOutInlineDatumValue(poolDatum);
  // Refs & Collateral
  txBuilder
    .readOnlyTxInReference(
      globalSettingsUtxo.input.txHash,
      globalSettingsUtxo.input.outputIndex
    )
    .invalidBefore(invalidBefore)
    .invalidHereafter(invalidAfter);
  console.log('Add invalidBefore, invalidHereafter');
  // Set collateral
  txBuilder.txInCollateral(
    collateral.input.txHash,
    collateral.input.outputIndex,
    collateral.output.amount,
    collateral.output.address
  );

  console.log('Add txInCollateral');

  txBuilder
    .changeAddress(walletAddress)
    .selectUtxosFrom(utxos)
    .requiredSignerHash(pubKeyHash)
    .setNetwork('preview')

  console.log('Add selectUtxosFrom');
  const unsignedTx = await txBuilder.complete();

  // ---- Debug: Save transaction object ----
  const txObj = txBuilder.meshTxBuilderBody;

  // Save to file for comparison

  console.log('Transaction saved to debugJson_current.json');

  // ---- Sign & Submit ----
  console.log('Transaction built successfully, attempting to sign...');
  console.log('Unsigned tx type:', typeof unsignedTx);
  console.log('Unsigned tx length:', unsignedTx?.length);

  try {
    const signedTx = await wallet.signTx(unsignedTx);
    console.log('Transaction signed successfully, attempting to submit...');

    const txHash = await wallet.submitTx(signedTx);
    console.log('Transaction submitted successfully:', txHash);

    return txHash;
  } catch (error) {
    console.error('Error in sign/submit process:', error);
    throw error;
  }
}
