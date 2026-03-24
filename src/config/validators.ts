import {
  applyParamsToScript,
  resolveScriptHash,
  serializePlutusScript,
  serializeRewardAddress,

} from "@meshsdk/core";
import {
  builtinByteString,
  conStr,
  outputReference,
  scriptAddress,


} from "@meshsdk/common";
import { SHA3 } from "sha3";

import blueprint from "./dexPlutus.json" with { type: "json" };
import utilBlueprint from "./plutus.json" with { type: "json" };
import { Token } from "@/types/general";
import { maestroNetwork } from "@/config/mesh";

// Always true validator
const cip113Validator = utilBlueprint.validators.filter(v => (
  v.title.includes("cip113.transfer.withdraw") // withdraw 0
));
const cip113ValidatorScript = applyParamsToScript(
  cip113Validator[0].compiledCode,
  [],
  "JSON",
);
const cip113ValidatorHash = resolveScriptHash(cip113ValidatorScript, "V3");

const dexInitParamTxHash = "af662d8505fe10362f49a89c02c0d190fc6d755481bbf490fd7b798df10ed010";
const dexInitParamTxIndex = 9;

// ---------- ORDER CANCEL ----------
export function getOrderCancelValidatorScript() {
  const validator = blueprint.validators.find(v =>
    v.title.includes("order_validator.validate_expired_order_cancel.withdraw")
  );
  if (!validator) throw new Error("Order Cancel validator not found");

  const netId = maestroNetwork == 'Preview' ? 0 : 1;

  const script = applyParamsToScript(validator.compiledCode, [], "JSON");
  const hash = resolveScriptHash(script, "V3");
  const rewardAddress = serializeRewardAddress(hash, true, netId);

  return { script, hash, rewardAddress };
}

// ---------- POOL BATCHING ----------
export const getAuthenData = () => {
  const authenValidator = blueprint.validators.filter(v =>
    v.title.includes("authen_minting_policy.authen_minting_policy.mint")
  );


  const authenValidatorScript = applyParamsToScript(
    authenValidator[0].compiledCode,
    [outputReference(dexInitParamTxHash, dexInitParamTxIndex)],
    "JSON"
  );

  const authenPolicyId = resolveScriptHash(authenValidatorScript, "V3");

  const netId = maestroNetwork == 'Preview' ? 0 : 1;

  const authenAddress = serializePlutusScript(
    { code: authenValidatorScript, version: "V3" },
    undefined,
    netId,
    true
  ).address;

  return { authenPolicyId, authenAddress };
};

export const getPoolData = (authenPolicyId: string) => {
  const poolValidator = blueprint.validators.filter(v =>
    v.title.includes("pool_validator.pool_validator.withdraw")
  );

  const poolValidatorScript = applyParamsToScript(
    poolValidator[0].compiledCode,
    [builtinByteString(authenPolicyId)],
    "JSON"
  );

  const poolStakeCredentialHash = resolveScriptHash(poolValidatorScript, "V3");

  const netId = maestroNetwork == 'Preview' ? 0 : 1;

  const poolValidatorAddress = serializePlutusScript(
    { code: cip113ValidatorScript, version: "V3" },
    poolStakeCredentialHash,
    netId,
    true
  ).address;

  const poolValidatorRewardAddress = serializeRewardAddress(
    poolStakeCredentialHash,
    true,
    netId
  );

  const poolAddressData = scriptAddress(
    cip113ValidatorHash,
    poolStakeCredentialHash,
    true
  );

  return {
    poolValidatorScript,
    poolStakeCredentialHash,
    poolValidatorAddress,
    poolValidatorRewardAddress,
    poolAddressData
  };
};


export function getPoolBatchingValidatorScript() {
  const validator = blueprint.validators.find(v =>
    v.title.includes("pool_validator.pool_batching_validator.withdraw")
  );
  if (!validator) throw new Error("Pool Batching validator not found");

  const { authenPolicyId } = getAuthenData();
  const { poolAddressData } = getPoolData(authenPolicyId);

  const netId = maestroNetwork == 'Preview' ? 0 : 1;

  const script = applyParamsToScript(
    validator.compiledCode,
    [builtinByteString(authenPolicyId), poolAddressData],
    "JSON"
  );
  const hash = resolveScriptHash(script, "V3");
  const rewardAddress = serializeRewardAddress(hash, true, netId);

  return { script, hash, rewardAddress };
}

// ---------- ORDER VALIDATOR ----------
export function getOrderValidatorScript() {
  const validator = blueprint.validators.find(v =>
    v.title.includes("order_validator.order_validator.withdraw")
  );
  if (!validator) throw new Error("Order validator not found");

  const { hash: poolBatchingValidatorHash } = getPoolBatchingValidatorScript();
  const { hash: orderCancelValidatorHash } = getOrderCancelValidatorScript();

  const script = applyParamsToScript(
    validator.compiledCode,
    [
      conStr(1, [builtinByteString(poolBatchingValidatorHash)]),
      conStr(1, [builtinByteString(orderCancelValidatorHash)])
    ],
    "JSON"
  );

  const netId = maestroNetwork == 'Preview' ? 0 : 1;

  const hash = resolveScriptHash(script, "V3");
  const rewardAddress = serializeRewardAddress(hash, true, netId);

  const scriptAddress = serializePlutusScript(
    { code: cip113ValidatorScript, version: "V3" },
    hash,
    netId,
    true
  ).address;

  return { script, hash, rewardAddress, scriptAddress };
}

// Lp creation
function sha3(hex: string): string {
  const hash = new SHA3(256);
  hash.update(hex, 'hex');
  return hash.digest('hex');
}

function normalizeAssets(a: string, b: string): [string, string] {
  if (a === 'lovelace' || a === '') {
    return [a, b];
  }
  if (b === 'lovelace' || b === '') {
    return [b, a];
  }
  if (a < b) {
    return [a, b];
  } else {
    return [b, a];
  }
}

export function computeLPAssetName(tokenA: Token, tokenB: Token): string {
  const [normalizedA, normalizedB] = normalizeAssets(
    tokenA.policyId + tokenA.assetName,
    tokenB.policyId + tokenB.assetName
  );

  const normalizedTokenA = {
    policyId: normalizedA.slice(0, 56),
    tokenName: normalizedA.slice(56),
  };
  const normalizedTokenB = {
    policyId: normalizedB.slice(0, 56),
    tokenName: normalizedB.slice(56),
  };
  const k1 = sha3(normalizedTokenA.policyId + normalizedTokenA.tokenName);
  const k2 = sha3(normalizedTokenB.policyId + normalizedTokenB.tokenName);
  return sha3(k1 + k2);
}
