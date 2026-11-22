/** Réseau cible de la dApp : Ethereum Sepolia. */

export const SEPOLIA_CHAIN_ID = 11155111

/** Format attendu par wallet_switchEthereumChain. */
export const SEPOLIA_CHAIN_ID_HEX = `0x${SEPOLIA_CHAIN_ID.toString(16)}` // 0xaa36a7

export const EXPLORER_URL = (import.meta.env.VITE_EXPLORER_URL || 'https://sepolia.etherscan.io').replace(
  /\/+$/,
  '',
)

export const RPC_URL = import.meta.env.VITE_RPC_URL || 'https://ethereum-sepolia-rpc.publicnode.com'

/** Paramètres de wallet_addEthereumChain, si Sepolia est absent du portefeuille. */
export const SEPOLIA_ADD_CHAIN_PARAMS = {
  chainId: SEPOLIA_CHAIN_ID_HEX,
  chainName: 'Sepolia',
  nativeCurrency: { name: 'Sepolia Ether', symbol: 'ETH', decimals: 18 },
  rpcUrls: [RPC_URL],
  blockExplorerUrls: [EXPLORER_URL],
}

export function explorerAddressUrl(address: string): string {
  return `${EXPLORER_URL}/address/${address}`
}

export function explorerTxUrl(txHash: string): string {
  return `${EXPLORER_URL}/tx/${txHash}`
}
