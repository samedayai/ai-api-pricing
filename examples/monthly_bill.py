"""Estimate a monthly API bill for every model in data/api_prices.json.

    python examples/monthly_bill.py --requests 1000 --input 2000 --output 500
    python examples/monthly_bill.py --requests 200 --input 50000 --output 1500 --cache 0.5 --batch
    python examples/monthly_bill.py --requests 1000 --input 2000 --output 500 --rate 1.53 --currency AUD

Same maths as the calculator at https://samedayai.co/tools/ai-api-cost-calculator
Standard library only. List prices before tax; cache-write and tool fees are not included.
"""
import argparse
import json
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "data" / "api_prices.json"


def cost_per_request(m, tokens_in, tokens_out, cache=0.0, batch=False):
    """US$ for one request. `cache` = share of input tokens that are cache hits (0..1)."""
    p = {"in": m["in"], "out": m["out"], "cached": m["cached"]}
    if m.get("long") and tokens_in > m["long"]["over"]:
        p = m["long"]  # long-request rates apply to the whole request
    usd = (tokens_in * (1 - cache) * p["in"] + tokens_in * cache * p["cached"] + tokens_out * p["out"]) / 1e6
    if batch:
        discount = m.get("batch") or m.get("offpeak")
        if discount:
            usd *= discount
    return usd


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--requests", type=float, required=True, help="requests per day")
    ap.add_argument("--input", type=float, required=True, help="input tokens per request")
    ap.add_argument("--output", type=float, required=True, help="output tokens per request")
    ap.add_argument("--cache", type=float, default=0.0, help="share of input that is cached, 0 to 1 (default 0)")
    ap.add_argument("--batch", action="store_true", help="use the batch API (or off-peak hours) where offered")
    ap.add_argument("--days", type=int, default=30)
    ap.add_argument("--rate", type=float, default=1.0, help="local currency units per US$1 (default 1 = show US$)")
    ap.add_argument("--currency", default="USD")
    ap.add_argument("--tier", choices=["top", "mid", "small"], help="only one tier")
    a = ap.parse_args()
    if not 0 <= a.cache <= 1:
        ap.error("--cache must be between 0 and 1")

    data = json.loads(DATA.read_text(encoding="utf-8"))
    rows = []
    for m in data["models"]:
        if a.tier and m["tier"] != a.tier:
            continue
        per = cost_per_request(m, a.input, a.output, a.cache, a.batch)
        rows.append((per * a.requests * a.days, per, m))
    rows.sort(key=lambda r: r[0])

    print(f"{a.requests:,.0f} requests/day x {a.days} days, {a.input:,.0f} in / {a.output:,.0f} out tokens, "
          f"{a.cache:.0%} cached{', batch/off-peak' if a.batch else ''}. Prices checked {data['checked']}.\n")
    print(f"{'Model':<24}{'Maker':<11}{'Per request':>14}{'Per month':>14}{'Per year':>14}")
    for month, per, m in rows:
        print(f"{m['name']:<24}{m['maker']:<11}{per * a.rate:>14.5f}{month * a.rate:>14,.2f}{month * 12 * a.rate:>14,.0f}")
    print(f"\nAmounts in {a.currency}. Estimates from list prices; always confirm on the maker's pricing page.")


if __name__ == "__main__":
    main()
