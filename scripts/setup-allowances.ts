import "dotenv/config";

import { ethers } from "ethers";

const USDC = "0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174";

// Polymarket core trading contracts (Polygon mainnet).
// Source of truth: https://docs.polymarket.com/resources/contract-addresses
const CTF_EXCHANGE = "0xE111180000d2663C0091e4f400237545B87B996B";
const NEG_RISK_CTF_EXCHANGE = "0xe2222d279d744050d28e00520010520000310F59";
const CTF = "0x4D97DCd97eC945f40cF65F87097ACe5EA0476045";
const NEG_RISK_ADAPTER = "0xd91E80cF2E7be2e162c6513ceD06f1dD0dA35296";

const ERC20_ABI = [
  "function approve(address spender, uint256 amount) external returns (bool)",
  "function allowance(address owner, address spender) external view returns (uint256)",
];

const ERC1155_ABI = [
  "function setApprovalForAll(address operator, bool approved) external",
  "function isApprovedForAll(address account, address operator) external view returns (bool)",
];

async function main() {
  const rpcUrl = process.env.NEXT_PUBLIC_POLYGON_RPC_URL;
  const privateKey = process.env.POLYMARKET_PRIVATE_KEY;

  if (!rpcUrl) throw new Error("Missing NEXT_PUBLIC_POLYGON_RPC_URL");
  if (!privateKey) throw new Error("Missing POLYMARKET_PRIVATE_KEY");

  const provider = new ethers.JsonRpcProvider(rpcUrl);
  const signer = new ethers.Wallet(privateKey, provider);

  const usdc = new ethers.Contract(USDC, ERC20_ABI, signer);
  const ctf = new ethers.Contract(CTF, ERC1155_ABI, signer);
  const adapter = new ethers.Contract(NEG_RISK_ADAPTER, ERC1155_ABI, signer);

  const max = ethers.MaxUint256;

  for (const exchange of [CTF_EXCHANGE, NEG_RISK_CTF_EXCHANGE]) {
    const current = (await usdc.allowance(await signer.getAddress(), exchange)) as bigint;
    if (current < max / 2n) {
      console.log(`Approving USDC for ${exchange}...`);
      const tx = await usdc.approve(exchange, max);
      await tx.wait();
    } else {
      console.log(`USDC allowance already set for ${exchange}`);
    }

    const approved = (await ctf.isApprovedForAll(await signer.getAddress(), exchange)) as boolean;
    if (!approved) {
      console.log(`Setting CTF approvalForAll for ${exchange}...`);
      const tx = await ctf.setApprovalForAll(exchange, true);
      await tx.wait();
    } else {
      console.log(`CTF approvalForAll already set for ${exchange}`);
    }

    const adapterApproved = (await adapter.isApprovedForAll(await signer.getAddress(), exchange)) as boolean;
    if (!adapterApproved) {
      console.log(`Setting NegRisk Adapter approvalForAll for ${exchange}...`);
      const tx = await adapter.setApprovalForAll(exchange, true);
      await tx.wait();
    } else {
      console.log(`NegRisk Adapter approvalForAll already set for ${exchange}`);
    }
  }

  console.log("Done — allowances set. You can now trade.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

