const fs = require("node:fs");

// The SOL/BTC market also has separate fixed-term USDC reserves.
const USDC_RESERVE = "D6q6wuQSrifJKZYpR1M8R4YawnLDtDsMmWM1NbBmgJ59";

(async () => {
  const timestamp = new Date(process.env.SCRAPE_TIMESTAMP ?? Date.now());
  const response = await fetch(
    `https://api.kamino.finance/reserves/batch/stats?reserve=${USDC_RESERVE}`,
    { signal: AbortSignal.timeout(60_000) },
  );
  if (!response.ok) {
    throw new Error(`Kamino reserve API returned ${response.status}`);
  }

  const reserves = await response.json();
  const reserve = reserves[USDC_RESERVE];
  if (reserve?.status !== "Active" || reserve.rateType !== "variable") {
    throw new Error("Unable to find active Kamino SOL/BTC USDC reserve");
  }

  const supplyApy = reserve.supplyApyBreakdown?.total;
  const rate = Number(supplyApy) * 100;
  const tvl = Number(reserve.totalSupplyUsd);
  if (
    !/^\d+(\.\d+)?$/.test(supplyApy) ||
    !Number.isFinite(rate) ||
    !Number.isFinite(tvl) ||
    tvl <= 0
  ) {
    throw new Error("Invalid Kamino USDC rate or total supply");
  }

  const results = {
    id: "kamino-usdc-main",
    timestamp: timestamp.toISOString(),
    protocol: "kamino",
    name: "USDC (SOL/BTC)",
    rate: Number(rate.toFixed(2)),
    tvl,
  };

  console.log(results);
  fs.writeFileSync("kamino-usdc-main.json", JSON.stringify(results) + "\n");
})();
