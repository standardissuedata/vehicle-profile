const base = 'https://standardissuedata.com';
const apiKey = process.env.SID_API_KEY?.trim();
const zip = process.argv[2] ?? '27701';
const radius = process.argv[3] ?? '250';

async function get(path) {
  const res = await fetch(new URL(path, base), {
    headers: { Authorization: `Bearer ${apiKey}` },
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`${path.split('?')[0]} returned HTTP ${res.status}`);
  return res.json();
}

async function main() {
  if (!apiKey) throw new Error(`Set SID_API_KEY. Get a starter key at ${base}/account#start-free`);
  if (!/^\d{5}$/.test(zip) || !/^\d+$/.test(radius) || Number(radius) < 1 || Number(radius) > 5_000) {
    throw new Error('Usage: node examples/gt3-search-to-history.mjs [5-digit ZIP] [radius in miles, 1–5000]');
  }

  const query = new URLSearchParams({
    make: 'porsche', model: 'porsche-911', generation: 'porsche-911-992-1',
    variant: '911-992-1-gt3', transmission: 'manual', zip, radius_miles: radius,
    currency: 'USD', sort: 'price_asc',
  });
  const search = await get(`/v1/listings?${query}`);
  const listing = search.listings.find(({ vin, currency, asking_price_minor }) =>
    /^[A-HJ-NPR-Z0-9]{17}$/.test(vin ?? '') && currency === 'USD' && Number.isInteger(asking_price_minor));
  if (!listing) {
    console.log(JSON.stringify({ searched_at: search.retrieved_at, matches: search.counts.listings,
      message: 'No priced USD listing with a VIN on this page. Try a larger radius.' }, null, 2));
    return;
  }

  const history = await get(`/v1/vehicles/vin/${listing.vin}`);
  console.log(JSON.stringify({
    searched_at: search.retrieved_at,
    matches: search.counts.listings,
    listing,
    gearbox: history.gearbox,
    listing_history: history.listing_history,
    price_history: history.price_history,
    bid_history: history.bid_history,
    transaction_history: history.transaction_history,
  }, null, 2));
}

try {
  await main();
} catch (error) {
  console.error(error instanceof Error ? error.message : 'SID lookup failed.');
  process.exitCode = 1;
}
