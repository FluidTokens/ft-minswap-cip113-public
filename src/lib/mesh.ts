import { getCip113Script } from '@/config/contract';
import { maestroKey, maestroNetwork } from '@/config/mesh';
import {
  computeLPAssetName,
  getOrderValidatorScript,
  getAuthenData,
} from '@/config/validators';
import { createAssetUnit, findUtxoWithToken } from '@/lib/utils';
import { getCollateral } from '@/lib/wallet';
import { SwapAction, Token } from '@/types/general';
import {
  Asset,
  AssetMetadata,
  BrowserWallet,
  deserializeAddress,
  MaestroProvider,
  MaestroSupportedNetworks,
  mConStr0,
  MeshTxBuilder,
  mConStr1,
  serializePlutusScript,
  stringToHex,
  mScriptAddress,
} from '@meshsdk/core';

class Mesh {
  private blockchainProvider: MaestroProvider;

  constructor() {
    // Initialize the Mesh class with the MaestroProvider
    this.blockchainProvider = new MaestroProvider({
      network: maestroNetwork as MaestroSupportedNetworks,
      apiKey: maestroKey,
    });
  }

  getProvider() {
    return this.blockchainProvider;
  }

  getCip113Address(address: string) {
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

  async fetchAssetBalance(address: string) {
    try {
      const assets = await this.blockchainProvider.fetchAddressAssets(address);
      return assets;
    } catch (error) {
      console.error('Error in fetchAssetBalance:', error);
      throw error;
    }
  }

  async fetchAssetInfo(assetUnit: Asset['unit']): Promise<AssetMetadata> {
    try {
      const res: AssetMetadata = (await this.blockchainProvider.fetchAssetMetadata(
        assetUnit
      )) as Promise<AssetMetadata>;

      return res
    } catch (error) {
      console.error('Error in fetchAssetInfo:', error);
      throw error;
    }
  }

  async sendCip113Token(
    toAddress: string, // not in cip113,
    amount: string,
    assetName: string,
    wallet: BrowserWallet
  ) {
    try {
      // Create builder tx
      const txBuilder = new MeshTxBuilder({
        fetcher: this.blockchainProvider,
        verbose: true,
      });

      // Get from wallet info
      const fromAddress = await wallet.getChangeAddress();
      const utxos = await wallet.getUtxos();
      const { pubKeyHash } = deserializeAddress(fromAddress);
      const collateral = await getCollateral(wallet, fromAddress);

      // Get policy script
      const { policy, scriptCbor, rewardAddress } = getCip113Script();

      // Create asset unit
      const assetNameHex = stringToHex(assetName);
      const assetUnit = policy + assetNameHex;

      // Sender and receiver cip113 address
      const senderAddress = this.getCip113Address(fromAddress).address;
      const receiverAddress = this.getCip113Address(toAddress).address;


      // Fetch all UTxOs at sender CIP113 address
      const cip113Utxos =
        await this.blockchainProvider.fetchAddressUTxOs(senderAddress);
      if (!cip113Utxos || cip113Utxos.length === 0) {
        throw new Error('No CIP113 UTxOs found for sender');
      }

      // Pick UTxO that contains the token
      const utxoWithToken = cip113Utxos.find((u) =>
        u.output.amount.some(
          (a) => a.unit === assetUnit && BigInt(a.quantity) >= BigInt(amount)
        )
      );

      if (!utxoWithToken) {
        throw new Error(
          `No UTxO with enough ${assetName} found in CIP113 address`
        );
      }

      // Balance in UTxO
      const tokenInUtxo = utxoWithToken.output.amount.find(
        (a) => a.unit === assetUnit
      )!;
      const totalQuantity = BigInt(tokenInUtxo.quantity);
      const sendQuantity = BigInt(amount);
      const changeQuantity = totalQuantity - sendQuantity;

      // console log all data
      console.log("TX DATA", {
        fromAddress,
        toAddress,
        amount,
        assetName,
        assetNameHex,
        assetUnit,
        senderAddress,
        receiverAddress,
        totalQuantity: totalQuantity.toString(),
        sendQuantity: sendQuantity.toString(),
        changeQuantity: changeQuantity.toString(),
        utxoWithToken: {
          txHash: utxoWithToken.input.txHash,
          outputIndex: utxoWithToken.input.outputIndex,
          amount: utxoWithToken.output.amount,
          address: utxoWithToken.output.address
        },
        policy,
        rewardAddress,
        pubKeyHash,
        collateral,
        cip113UtxosCount: cip113Utxos.length,
        walletUtxosCount: utxos.length
      })

      // CIP113 transfer
      const unsignedTx = await txBuilder
        // spend cip113 input
        .spendingPlutusScriptV3()
        .txIn(
          utxoWithToken.input.txHash,
          utxoWithToken.input.outputIndex,
          utxoWithToken.output.amount,
          utxoWithToken.output.address
        )
        .txInInlineDatumPresent()
        .txInScript(scriptCbor)
        .txInRedeemerValue(mConStr0([]))

        // Send token to receiver CIP113 address
        .txOut(receiverAddress, [
          { unit: assetUnit, quantity: sendQuantity.toString() },
        ])
        // Send remaining tokens back to sender CIP113 address (if > 0)
        .txOut(
          senderAddress,
          changeQuantity > BigInt(0)
            ? [{ unit: assetUnit, quantity: changeQuantity.toString() }]
            : []
        )

        // execute withdraw 0 on cip113 contract
        .withdrawalPlutusScriptV3()
        .withdrawal(rewardAddress, '0')
        .withdrawalScript(scriptCbor)
        .withdrawalRedeemerValue(mConStr0([]))

        .changeAddress(fromAddress)

        // Set collateral
        .txInCollateral(collateral.txHash, collateral.outputIndex!)
        .setTotalCollateral('2000000')

        .selectUtxosFrom(utxos)
        .requiredSignerHash(pubKeyHash)
        .setNetwork(maestroNetwork == 'Preview' ? 'preview' : 'mainnet')

        .complete();

      const signedTx = await wallet.signTx(unsignedTx, true);
      const txHash = await wallet.submitTx(signedTx);

      return txHash;
    } catch (error) {
      console.error('Error in sendCip113Token:', error);
      throw error;
    }
  }

  async swap(
    tokenA: Token,
    tokenB: Token,
    tokenQuantity: bigint, // Already with decimals calculation
    wallet: BrowserWallet,
    action: SwapAction // If buy, tokenA need to be ADA, if sell, tokenB need to be ADA
  ) {
    try {
      if (action == SwapAction.BUY && tokenA.isAda == false) {
        throw new Error('If action is BUY, tokenA need to be ADA');
      }

      if (action == SwapAction.SELL && tokenB.isAda == false) {
        throw new Error('If action is SELL, tokenB need to be ADA');
      }

      const txBuilder = new MeshTxBuilder({
        fetcher: this.blockchainProvider,
        verbose: true,
      });

      // Address utente (wallet) e CIP113 address
      const fromAddress = await wallet.getChangeAddress();
      const { pubKeyHash } = deserializeAddress(fromAddress);

      // UTxOs e collateral
      const utxos = await wallet.getUtxos();
      const collateral = await getCollateral(wallet, fromAddress);

      // Script order + cip113
      const {
        policy,
        rewardAddress: cip113RewardAddress,
        scriptCbor: cip113ValidatorScript,
      } = getCip113Script();
      const { scriptAddress: orderValidatorAddress } =
        getOrderValidatorScript();

      // Get authentication policy ID
      const { authenPolicyId } = getAuthenData();

      // Batcher fee
      const maxBatcherFee = BigInt(6000000);
      const batcherFee = BigInt(2.8e6);

      // LP
      const lpAssetName = computeLPAssetName(tokenA, tokenB);

      console.log("lpAssetName", lpAssetName)

      // Asset to pay
      const allAssetToPay: Asset[] = [
        {
          unit:
            tokenA.policyId + tokenA.assetName === ''
              ? 'lovelace'
              : tokenA.policyId + tokenA.assetName,
          quantity: tokenQuantity.toString(),
        },
        {
          unit: 'lovelace',
          quantity: batcherFee.toString(), // 2.8 ADA for the transaction fee
        },
        {
          unit: 'lovelace',
          quantity: 2.5e6.toString() // 5 ADA for fee transaction
        },
      ];

      // Array of asset, but sum if unit is the same
      const assetToPay = allAssetToPay.reduce((acc, asset) => {
        const existingAsset = acc.find((a) => a.unit === asset.unit);
        if (existingAsset) {
          existingAsset.quantity = (
            BigInt(existingAsset.quantity) + BigInt(asset.quantity)
          ).toString();
        } else {
          acc.push({ ...asset });
        }
        return acc;
      }, [] as Asset[]);

      // Costruzione dell'ordine (Datum)
      const orderStep = mConStr0([
        action === SwapAction.BUY ? mConStr1([]) : mConStr0([]), // True (a_to_b_direction) for BUY
        mConStr0([tokenQuantity]), // swap amount option
        1, // minimum_receive
        mConStr0([]), // False
      ]);

      const orderDatum = mConStr0([
        mConStr0([pubKeyHash]), // user PKH
        mScriptAddress(policy, pubKeyHash), // smart user address (cip113)
        mConStr0([]),
        mScriptAddress(policy, pubKeyHash), // di nuovo smart user address
        mConStr0([]),
        mConStr0([
          authenPolicyId, // authentication policy id
          lpAssetName, // nome LP token
        ]),
        orderStep,
        maxBatcherFee, // max_batcher_fee (6 ADA)
        mConStr1([]), // expiry opzionale
      ]);

      // If action is sell, need to add plutus stuff to builder
      if (action === SwapAction.SELL) {
        // Sender address
        const senderAddress = this.getCip113Address(fromAddress).address;

        // Calculation cip113 change
        const cip113unit = createAssetUnit(tokenA.policyId, tokenA.name);

        // Fetch all UTxOs at sender CIP113 address
        const utxoWithToken = await findUtxoWithToken(
          this.blockchainProvider,
          senderAddress,
          cip113unit,
          tokenQuantity
        );

        // Balance in UTxO
        const tokenInUtxo = utxoWithToken.output.amount.find(
          (a) => a.unit === cip113unit
        )!;
        const totalQuantity = BigInt(tokenInUtxo.quantity);
        const cip113Change = totalQuantity - tokenQuantity;

        txBuilder
          .spendingPlutusScriptV3()
          .txIn(
            utxoWithToken.input.txHash,
            utxoWithToken.input.outputIndex,
            utxoWithToken.output.amount,
            utxoWithToken.output.address
          )
          .txInInlineDatumPresent()
          .txInScript(cip113ValidatorScript)
          .txInRedeemerValue(mConStr0([]))
          // cip 113 withdrawal
          .withdrawalPlutusScriptV3()
          .withdrawal(cip113RewardAddress, '0')
          .withdrawalScript(cip113ValidatorScript)
          .withdrawalRedeemerValue(mConStr0([]))
          // cip113 provider change
          .txOut(utxoWithToken.output.address, [
            { unit: cip113unit, quantity: String(cip113Change) },
          ]);
      }


      // console all data
      console.log("SWAP TX DATA", {
        tokenA,
        tokenB,
        tokenQuantity: tokenQuantity.toString(),
        action,
        fromAddress,
        pubKeyHash,
        policy,
        cip113RewardAddress,
        orderValidatorAddress,
        maxBatcherFee: maxBatcherFee.toString(),
        batcherFee: batcherFee.toString(),
        lpAssetName,
        assetToPay,
        orderDatum,
        orderStep,
        ...(action === SwapAction.SELL && {
          senderAddress: this.getCip113Address(fromAddress).address,
          cip113unit: createAssetUnit(tokenA.policyId, tokenA.name),
          cip113Change: "calculated_in_sell_block"
        })
      })



      // Creazione tx: output verso orderValidator con inline datum
      const unsignedTx = await txBuilder
        .txOut(orderValidatorAddress, assetToPay)
        .txOutInlineDatumValue(orderDatum)
        .txInCollateral(collateral.txHash, collateral.outputIndex!)
        .setTotalCollateral('3000000')
        .changeAddress(fromAddress)
        .selectUtxosFrom(utxos)
        .requiredSignerHash(pubKeyHash)
        .setNetwork(maestroNetwork == 'Preview' ? 'preview' : 'mainnet')
        .complete();

      const signedTx = await wallet.signTx(unsignedTx, true);
      const txHash = await wallet.submitTx(signedTx);

      return txHash;
    } catch (error) {
      console.error('Error in swap:', error);
      throw error;
    }
  }
}

export default Mesh;

export const getMesh = () => {
  return new Mesh();
};
