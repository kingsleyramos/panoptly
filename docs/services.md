# Services, costs and limits

All rows checked 2026-12-10. Re-check before relying on a number older than six months.

| Service | Used for | Cost | Limits and gotchas | Source |
|---|---|---|---|---|
| GitHub (public repo) | Code, issues, PRs | Free | None that matter here | — |
| GitHub Actions | CI, building installers | Free for standard hosted runners in public repos | Private repos would get $12/mo (Free plan) of compute; macOS minutes cost about 10x Linux | [billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions), [runner pricing](https://docs.github.com/en/billing/reference/actions-runner-pricing) |
| GitHub Releases | Hosting installers and auto-updates | Free | Each file under 2 GiB, up to 1,000 files per release, no bandwidth limit | [about releases](https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases) |
| ip.kingsleyramos.dev | Exit-IP and location check (recommended default) | Client's own endpoint | Accepts any User-Agent; already supported by the app's parser | `src/shared/echoParse.ts` |
| ipapi.co | Exit-IP check (today's default) | Free trial only; paid from $12/mo (annual) for 60K lookups/mo | Free trial is capped at 100 lookups/day and is not for production. Behind Cloudflare, which blocks browser User-Agents | [pricing](https://ipapi.co/pricing/), [API](https://ipapi.co/api/) |
| ip-api.com | Fallback IP echo (parser supports it) | Free for non-commercial use; pro from €13.3/mo | 45 requests/min; commercial use banned on free tier | [legal](https://ip-api.com/docs/legal) |
| Apple Developer Program | Signing and notarizing the macOS app | $99/yr | Required for apps distributed outside the Mac App Store | [membership](https://developer.apple.com/programs/whats-included/), [notarization](https://developer.apple.com/developer-id/) |
| Azure Artifact Signing | Signing the Windows app | $9.99/mo (Basic, 5,000 signatures) | Individuals must be in the US or Canada and pass ID checks; billed the full month; SmartScreen still warns until reputation builds | [prices API](https://prices.azure.com/api/retail/prices?$filter=contains(serviceName,'Signing')), [quickstart](https://learn.microsoft.com/en-us/azure/artifact-signing/quickstart), [SmartScreen](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/smartscreen-reputation) |
| OV code-signing certificate (e.g. SSL.com) | Windows signing outside US/Canada | From $129/yr, plus a $379 hardware token or a cloud-signing fee | Hardware or cloud key storage required since June 2023; SmartScreen still warns at first | [SSL.com](https://www.ssl.com/certificates/code-signing/buy/) |
