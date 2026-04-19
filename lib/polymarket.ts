import "server-only";

import { ClobClient } from "@polymarket/clob-client";
import { ethers, type TypedDataDomain, type TypedDataField } from "ethers";

let _client: ClobClient | null = null;

export async function getClobClient(): Promise<ClobClient> {
  if (_client) return _client;

  const rpcUrl = process.env.NEXT_PUBLIC_POLYGON_RPC_URL;
  const privateKey = process.env.POLYMARKET_PRIVATE_KEY;
  const funderAddress = process.env.POLYMARKET_FUNDER_ADDRESS;
  const host = process.env.CLOB_API_URL;

  if (!rpcUrl) throw new Error("Missing NEXT_PUBLIC_POLYGON_RPC_URL");
  if (!privateKey) throw new Error("Missing POLYMARKET_PRIVATE_KEY");
  if (!funderAddress) throw new Error("Missing POLYMARKET_FUNDER_ADDRESS");
  if (!host) throw new Error("Missing CLOB_API_URL");

  const provider = new ethers.JsonRpcProvider(rpcUrl);
  const wallet = new ethers.Wallet(privateKey, provider);

  // @polymarket/clob-client expects an ethers-v5-style signer with `_signTypedData`.
  const signer = {
    getAddress: () => wallet.getAddress(),
    _signTypedData: (
      domain: TypedDataDomain,
      types: Record<string, TypedDataField[]>,
      value: Record<string, unknown>,
    ) => wallet.signTypedData(domain, types, value),
  };

  // Derive (or create) the L2 API key once and reuse it.
  const bootstrap = new ClobClient(host, 137, signer);
  const creds = await bootstrap.createOrDeriveApiKey();

  // signature_type=2 for browser wallets (Phantom/GnosisSafe proxy funder address)
  _client = new ClobClient(
    host,
    137,
    signer,
    creds,
    2,
    funderAddress,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    true,
  );

  return _client;
}

