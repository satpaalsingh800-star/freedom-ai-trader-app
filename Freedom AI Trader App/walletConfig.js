
export const WALLET_NETWORKS = {
  BNB: {
    id: 'bnb',
    name: 'BNB Smart Chain',
    symbol: 'BNB',
    standard: 'BEP-20',
    chainId: 56,
    address: '0xd5A32dB6402B0B640E0F691C1Bf08C3ac7e96561',
    explorer: 'https://bscscan.com',
  },

  SOLANA: {
    id: 'solana',
    name: 'Solana',
    symbol: 'SOL',
    standard: 'SPL',
    address: '8EMrY1R6QSJStSn3EQYrbvd2AvumE1U8YTjMXY1cSn21',
    explorer: 'https://solscan.io',
  },

  TRON: {
    id: 'tron',
    name: 'TRON',
    symbol: 'TRX',
    standard: 'TRC-20',
    address: 'TE5BxE2GHAcKcAspqgZJTL51SgLAeuURvq',
    explorer: 'https://tronscan.org',
  },
};

export const WALLET_ACTIONS = {
  SEND: 'send',
  RECEIVE: 'receive',
};

export const getWalletNetworks = () =>
  Object.values(WALLET_NETWORKS);

export const getWalletNetwork = (networkId) =>
  getWalletNetworks().find(
    network => network.id === networkId
  ) || null;

