import type { OpenAjoConfig } from "@openajo/sdk";

/**
 * Public Stellar testnet deployment (see README "On-chain references").
 * These are contract addresses, not secrets; any NEXT_PUBLIC_ env var set at
 * build time overrides them, so a fork can point the app at its own deploy.
 */
const TESTNET = {
  rpcUrl: "https://soroban-testnet.stellar.org",
  networkPassphrase: "Test SDF Network ; September 2015",
  circleContractId: "CA6NVGUC5LOZPOR3B266YXCA2TKXF4SH3362S4HRS5RQU53IDIM5F7FU",
  reputationContractId: "CD465NGKMGF2E6RGGL5DDMG3RZZFDINUR755FH3XRUZLMSQHTEBJWFD6",
  readSource: "GCJDSDNBS5PYOEKUO2PUCE2HRJ6V5IUPC4YBN65XQ4LB5EWKUQBPKHYR",
  tokenId: "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC",
};

/** Client-side config: NEXT_PUBLIC_ env (inlined at build), else the testnet deploy. */
export function chainConfig(): OpenAjoConfig {
  return {
    rpcUrl: process.env.NEXT_PUBLIC_RPC_URL || TESTNET.rpcUrl,
    networkPassphrase: process.env.NEXT_PUBLIC_NETWORK_PASSPHRASE || TESTNET.networkPassphrase,
    circleContractId: process.env.NEXT_PUBLIC_CIRCLE_CONTRACT_ID || TESTNET.circleContractId,
    reputationContractId:
      process.env.NEXT_PUBLIC_REPUTATION_CONTRACT_ID || TESTNET.reputationContractId,
    readSource: process.env.NEXT_PUBLIC_READ_SOURCE || TESTNET.readSource,
  };
}

export const TOKEN_ID = process.env.NEXT_PUBLIC_TOKEN_ID || TESTNET.tokenId;
export const INDEXER_URL = process.env.NEXT_PUBLIC_INDEXER_URL ?? "";
