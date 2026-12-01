export function getUmbrelAppIds() {
  return {
    bitcoin:
      process.env.UMBREL_BITCOIN_APP_ID === "bitcoin-knots"
        ? "bitcoin-knots"
        : "bitcoin",
    indexer:
      process.env.UMBREL_DOJO_INDEXER_BATCH_SUPPORT === "active"
        ? "fulcrum"
        : "electrs",
    roninui: process.env.APP_ID ?? "denny-roninui",
    mempoolInstalled: process.env.UMBREL_MEMPOOL_INSTALLED === "true",
  };
}
