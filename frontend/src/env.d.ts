/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_REGISTRY_ADDRESS: string
  readonly VITE_REGISTRY_DEPLOY_BLOCK?: string
  readonly VITE_RPC_URL: string
  readonly VITE_API_URL: string
  readonly VITE_EXPLORER_URL: string
  readonly VITE_IPFS_GATEWAY?: string
  readonly VITE_USE_MOCKS?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
