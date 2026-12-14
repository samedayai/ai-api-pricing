# Contributing to ai-api-pricing

Prices move fast, so corrections are the most valuable thing you can send. Thank you.

## Rules

1. **The maker's own pricing page is the only source.** Not a blog post, a reseller, a cloud marketplace or a screenshot on social media. The page must be in `sources` in `data/api_prices.json`.
2. **Standard tier, list price, US dollars per 1 million tokens.** No promotional, enterprise, regional or priority-tier prices.
3. **Copy the rules, not just the numbers.** If a model has long-context rates (`long`), a batch discount (`batch`) or off-peak pricing (`offpeak`), include them exactly as the maker describes them.
4. **Update `checked`** to the date you verified *every* price in the file. If you only checked one model, say so in the pull request and leave `checked` alone; a maintainer will re-check the rest.
5. **Never guess.** If the maker hasn't published a price, leave the model out.
6. Ids are stable (usually the API model name, lowercased). Don't rename an existing id; add a new entry for a new model and remove retired models in a separate commit.

## Workflow

```bash
# edit data/api_prices.json, then:
node scripts/validate.mjs   # must pass (warnings are fine to discuss)
node scripts/build.mjs      # regenerates csv/ and the README tables
git add data csv README.md
```

Open a pull request with the link(s) you checked in the description. CI repeats both steps and fails if the generated files are out of date.

## Scope

Today the file covers the major text models from OpenAI, Anthropic, Google and DeepSeek. Suggestions for other makers are welcome as an issue first: we'd rather keep a smaller list accurate than a big one stale.

By contributing you agree that your contributions are licensed under the MIT licence and that you will follow our [Code of Conduct](CODE_OF_CONDUCT.md).
