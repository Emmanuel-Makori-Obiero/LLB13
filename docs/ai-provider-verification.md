# AI provider verification

Checked 7 December 2026.

Groq's official model documentation lists `openai/gpt-oss-20b` and `openai/gpt-oss-120b` as supported model IDs and documents the live catalog endpoint. [1]

A request to Groq's live `/models` endpoint from this sandbox returned HTTP 401 because no sandbox credential was available at the time. No credential was requested, printed, or stored. The owner has since confirmed that the corresponding Supabase server secrets exist.

OpenRouter's official documentation identifies `openrouter/free` as the Free Models Router. It selects from free models currently available through OpenRouter, so the implementation uses that router instead of a hard-coded free-model slug. [2] OpenRouter also notes that free-model availability and rate limits can change. The Edge Function therefore treats 400/404 as model-route cooldowns and 429 as a temporary cooldown honoring `retry-after` with a minimum floor.

## References

[1]: https://console.groq.com/docs/models "Groq supported models"
[2]: https://openrouter.ai/docs/guides/routing/routers/free-router "OpenRouter Free Models Router"
