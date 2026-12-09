// Fabricated protocol fixture. Never exported as real market data or used by the app.
import { fetchIndianMarket } from "../../src/market.js";
export async function marketFixture() {
  const d = await fetchIndianMarket({}, async (url) => {
    if (url.includes("/chart/")) {
      const symbol = decodeURIComponent(
        new URL(url).pathname.split("/").at(-1),
      );
      return Response.json({
        chart: {
          result: [
            {
              meta: { symbol, currency: "INR" },
              timestamp: Array.from(
                { length: 30 },
                (_, i) => Date.UTC(2026, 9, i + 1) / 1000,
              ),
              indicators: {
                quote: [
                  {
                    close: Array.from({ length: 30 }, (_, i) => 100 + i),
                    volume: Array(30).fill(1000),
                  },
                ],
              },
            },
          ],
        },
      });
    }
    return new Response(
      url.includes("/rss/")
        ? "<rss><channel></channel></rss>"
        : "<p>Fixture revenue growth: 8%; debt/equity: 0.2; this is fabricated test text.</p>",
    );
  });
  d.name = "Fabricated NSE protocol fixture";
  return d;
}
