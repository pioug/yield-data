const fs = require("node:fs");

const API_URL = "https://api.jup.ag/lend/v2/v1/main";
const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

async function fetchTokens(market) {
  const response = await fetch(`${API_URL}/${market}/tokens`, {
    signal: AbortSignal.timeout(60_000),
  });
  if (!response.ok) {
    throw new Error(`Jupiter ${market} API returned ${response.status}`);
  }
  return response.json();
}

(async () => {
  const timestamp = new Date(process.env.SCRAPE_TIMESTAMP ?? Date.now());
  const [lending, liquidity] = await Promise.all([
    fetchTokens("lending"),
    fetchTokens("liquidity"),
  ]);
  const vault = lending.find((token) => token.assetAddress === USDC_MINT);
  const usdc = liquidity.find((token) => token.address === USDC_MINT);

  if (!vault || !usdc || usdc.decimals !== 6) {
    throw new Error("Unable to find Jupiter USDC lending and liquidity data");
  }

  // Earn shows the vault's compounded rate and the liquidity pool's total supply.
  const apr = Number(vault.totalRate) / 10_000;
  const apy = ((1 + apr / 365) ** 365 - 1) * 100;
  const tvl = (Number(usdc.totalSupply) / 10 ** usdc.decimals) * Number(usdc.price);
  if (
    !/^\d+$/.test(vault.totalRate) ||
    !Number.isFinite(apy) ||
    !Number.isFinite(tvl) ||
    tvl <= 0
  ) {
    throw new Error("Invalid Jupiter USDC rate or total supply");
  }

  const results = {
    id: "jup-usdc",
    timestamp: timestamp.toISOString(),
    protocol: "jup",
    name: "USDC",
    rate: Number(apy.toFixed(2)),
    tvl,
  };

  console.log(results);
  fs.writeFileSync("jup-usdc.json", JSON.stringify(results) + "\n");
})();
