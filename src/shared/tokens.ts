import { MaestroSupportedNetworks } from '@meshsdk/core';
import { Token } from '@/types/general';
import { getCip113Script } from '@/config/contract';

export const adaToken: Token = {
  name: 'ADA',
  icon: '/images/tokens/ada.webp',
  assetName: '',
  policyId: '',
  isAda: true,
  decimals: 6,
  ticker: 'ADA',
};

const { policy } = getCip113Script()

export const tokens: {
  [network in MaestroSupportedNetworks]: Token[];
} = {
  Mainnet: [{
    name: 'realUSDC',
    icon: '/images/tokens/usdm.webp',
    policyId: policy,
    assetName: '7265616c55534443',
    isAda: false,
    decimals: 0,
    ticker: 'realUSDC',
  },],
  Preprod: [{
    name: 'realUSDC',
    icon: '/images/tokens/usdm.webp',
    policyId: policy,
    assetName: '7265616c55534443',
    isAda: false,
    decimals: 0,
    ticker: 'realUSDC',
  },],
  Preview: [
    {
      name: 'realUSDC',
      icon: '/images/tokens/usdm.webp',
      policyId: policy,
      assetName: '7265616c55534443',
      isAda: false,
      decimals: 0,
      ticker: 'realUSDC',
    },
  ],
};

export const getTokenByTicker = (
  ticker: string,
  network: MaestroSupportedNetworks
): Token => {
  const token = tokens[network].find((token) => token.ticker === ticker);
  if (!token) throw new Error(`Token ${ticker} not found in ${network}`);
  return token;
};