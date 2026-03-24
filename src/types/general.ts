export enum SwapDirection {
  FROM = 'from',
  TO = 'to',
}

export enum SwapAction {
  BUY = 'buy',
  SELL = 'sell',
}

export type Token = {
  name: string,
  icon: string,
  policyId: string,
  assetName: string,
  decimals: number,
  ticker: string,
  isAda: boolean
}