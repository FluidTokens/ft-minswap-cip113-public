// services/serverBatcherOrders.ts
import {
  deserializeDatum,
  MaestroProvider,
  mConStr0,
  mConStr1,
  SLOT_CONFIG_NETWORK,
  unixTimeToEnclosingSlot,
  MaestroSupportedNetworks,
  MeshTxBuilder,
  deserializeAddress,
  serializeAddressObj,
  type UTxO,
  MeshWallet,
} from '@meshsdk/core';
import {
  getOrderValidatorScript,
  getPoolData,
  getPoolBatchingValidatorScript,
  getAuthenData,
} from '@/config/validators';
import { getCip113Script } from '@/config/contract';
import { maestroKey, maestroNetwork } from '@/config/mesh';
import type { BatchOrderResult, BatchOrderSuccess, BatchOrderError, BatchAllOrdersResponse } from './batcherOrders';

/**
 * Batch a single order using server wallet
 */
async function batchSingleOrder(
  wallet: MeshWallet,
  orderUtxo: UTxO,
  blockchainProvider: MaestroProvider
): Promise<BatchOrderResult> {
  try {
    // Get from wallet info
    const walletAddress = wallet.getUsedAddress();
    const utxos = await wallet.getUtxos();
    const { pubKeyHash } = deserializeAddress(walletAddress.toBech32());
    const collateral = await wallet.getCollateral();

    if (!collateral) {
      throw new Error('No collateral found in wallet');
    }

    //const offlineEvaluator = new OfflineEvaluator(blockchainProvider, maestroNetwork === 'Preview' ? 'preview' : 'mainnet');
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
    const poolBatchingScriptTxHash = "85e83c7cab230207f913245a43c9c25efaa9124a69e6116cb2bb6d966364ab2a";
    const poolBatchingScriptTxIndex = 0;
    const poolScriptTxHash = "7f3ae62c327604df8689f53ba4079f4c42e5c5dc8754c2dd27172d1d124f7f4b";
    const poolScriptTxIndex = 0;
    const orderScriptTxHash = "c5291bac8918c4067783388da62e1d68c8fb8cd75fe50dc71a74bcb8e3caae7b";
    const orderScriptTxIndex = 0;

    // ---- Fetch UTxOs ----
    const poolUtxos = await blockchainProvider.fetchAddressUTxOs(poolValidatorAddress);
    const globalSettingsUtxos = await blockchainProvider.fetchAddressUTxOs(authenAddress);

    const poolUtxo = poolUtxos[0];
    const globalSettingsUtxo = globalSettingsUtxos[0];

    if (!poolUtxo) throw new Error('Pool utxo not found!');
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
    const lpAssetFromPool = poolUtxo.output.amount.find(
      (asset) =>
        asset.unit !== 'lovelace' &&
        asset.unit.startsWith(authenPolicyId) &&
        asset.quantity !== '1'
    );

    if (!lpAssetFromPool) {
      throw new Error('LP asset not found in pool UTXO');
    }

    const poolAssetLpName = lpAssetFromPool.unit.slice(authenPolicyId.length);
    const poolAssetLpQuantity = lpAssetFromPool.quantity;

    // Find the auth asset
    const authAssetFromPool = poolUtxo.output.amount.find(
      (asset) =>
        asset.unit !== 'lovelace' &&
        asset.quantity === '1' &&
        asset.unit.startsWith(authenPolicyId)
    );

    if (!authAssetFromPool) {
      throw new Error('Auth asset not found in pool UTXO');
    }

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
    const usedBatcherFee = 2.8e6;

    const orderAssetB = {
      unit: tokenBAsset.fields[0].bytes + tokenBAsset.fields[1].bytes,
    };

    // Calculate the expected output amount using constant product formula WITH trading fee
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
      BigInt(orderSwapAmount),
      base_fee_a_numerator
    );

    const poolBatchingRedeemer = mConStr0([
      3, // batcher index (0 = Samir, 1 = Lorenzo)
      [usedBatcherFee],
      '00',
      mConStr1([]),
      [mConStr1([])],
    ]);

    // ---- Pool update ----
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
    console.log('  - Collateral:', collateral[0].input.txHash, '#', collateral[0].input.outputIndex);
    console.log('==========================================\n');

    // ---- Time bounds ----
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

    // Calculate remaining lovelace after swap
    const orderOutputLovelace = orderLovelaceAmount - orderSwapAmount - usedBatcherFee;

    console.log("orderLovelaceAmount", orderLovelaceAmount);
    console.log("orderOutputLovelace", orderOutputLovelace);
    console.log("orderSwapAmount", orderSwapAmount);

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
          quantity: String(poolAssetLpQuantity),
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
      collateral[0].input.txHash,
      collateral[0].input.outputIndex,
      collateral[0].output.amount,
      collateral[0].output.address
    );

    console.log('Add txInCollateral');

    txBuilder
      .changeAddress(walletAddress.toBech32())
      .selectUtxosFrom(utxos)
      .requiredSignerHash(pubKeyHash)
      .setNetwork('preview');

    console.log('Add selectUtxosFrom');
    const unsignedTx = await txBuilder.complete();

    // ---- Sign & Submit ----
    console.log('Transaction built successfully, attempting to sign...');

    const signedTx = await wallet.signTx(unsignedTx);
    console.log('Transaction signed successfully, attempting to submit...');

    const txHash = await wallet.submitTx(signedTx);
    console.log('Transaction submitted successfully:', txHash);

    return {
      success: true,
      txHash: orderUtxo.input.txHash,
      outputIndex: orderUtxo.input.outputIndex,
      submittedTxHash: txHash,
    } as BatchOrderSuccess;

  } catch (error) {
    console.error('Error batching order:', error);
    return {
      success: false,
      txHash: orderUtxo.input.txHash,
      outputIndex: orderUtxo.input.outputIndex,
      error: error instanceof Error ? error.message : 'Unknown error',
      errorDetails: error,
    } as BatchOrderError;
  }
}

/**
 * Batch all pending orders using server wallet with mnemonic
 */
export async function batchAllOrders(mnemonic: string): Promise<BatchAllOrdersResponse> {
  // Initialize the Mesh class with the MaestroProvider
  const blockchainProvider = new MaestroProvider({
    network: maestroNetwork as MaestroSupportedNetworks,
    apiKey: maestroKey,
  });

  // Initialize wallet from mnemonic
  const wallet = new MeshWallet({
    networkId: 0, // 0 for preview, 1 for mainnet
    fetcher: blockchainProvider,
    submitter: blockchainProvider,
    key: {
      type: 'mnemonic',
      words: mnemonic.split(','),
    },
  });

  // Initialize wallet
  await wallet.init();


  // Get order validator address
  const { scriptAddress: orderValidatorAddress } = getOrderValidatorScript();

  // Fetch all order UTxOs
  const orderUtxos = await blockchainProvider.fetchAddressUTxOs(orderValidatorAddress);

  if (!orderUtxos || orderUtxos.length === 0) {
    return {
      totalOrders: 0,
      successfulOrders: [],
      failedOrders: [],
      successCount: 0,
      failureCount: 0,
    };
  }

  console.log(`\n🚀 Starting batch processing for ${orderUtxos.length} orders...\n`);

  const results: BatchOrderResult[] = [];

  // Process each order one by one
  for (let i = 0; i < orderUtxos.length; i++) {
    const orderUtxo = orderUtxos[i];
    console.log(`\n📦 Processing order ${i + 1}/${orderUtxos.length}`);
    console.log(`   UTxO: ${orderUtxo.input.txHash}#${orderUtxo.input.outputIndex}`);

    const result = await batchSingleOrder(wallet, orderUtxo, blockchainProvider);
    results.push(result);

    if (result.success) {
      console.log(`   ✅ Success! TxHash: ${result.submittedTxHash}`);
    } else {
      console.log(`   ❌ Failed: ${result.error}`);
    }

    // Small delay between orders to avoid rate limiting
    if (i < orderUtxos.length - 1) {
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }

  // Separate successful and failed orders
  const successfulOrders = results.filter((r): r is BatchOrderSuccess => r.success);
  const failedOrders = results.filter((r): r is BatchOrderError => !r.success);

  console.log(`\n\n📊 Batch Processing Complete!`);
  console.log(`   Total Orders: ${orderUtxos.length}`);
  console.log(`   ✅ Successful: ${successfulOrders.length}`);
  console.log(`   ❌ Failed: ${failedOrders.length}\n`);

  return {
    totalOrders: orderUtxos.length,
    successfulOrders,
    failedOrders,
    successCount: successfulOrders.length,
    failureCount: failedOrders.length,
  };
}
