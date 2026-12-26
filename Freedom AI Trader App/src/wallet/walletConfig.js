export const WALLET_NETWORKS = {
  BNB: {
    id: 'BNB',
    name: 'BNB Smart Chain',
    symbol: 'BNB',
    standard: 'BEP-20',
    chainId: 56,
    explorer: 'https://bscscan.com'
  },

  SOLANA: {
    id: 'SOLANA',
    name: 'Solana',
    symbol: 'SOL',
    standard: 'SPL',
    explorer: 'https://explorer.solana.com'
  },

  TRON: {
    id: 'TRON',
    name: 'TRON',
    symbol: 'TRX',
    standard: 'TRC-20',
    explorer: 'https://tronscan.org'
  }
};

export const WALLET_ACTIONS = {
  SEND: 'SEND',
  RECEIVE: 'RECEIVE'
};

export const getWalletNetworks = () => {
  return Object.values(WALLET_NETWORKS);
};

export const getWalletNetwork = (networkId) => {
  return WALLET_NETWORKS[networkId] || null;
}; 
