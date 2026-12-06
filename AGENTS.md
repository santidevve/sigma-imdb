<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Security Guardrails (SigmaIMDb)

- **HTTP Security Headers & CSP**: Keep global security headers (`X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, `Permissions-Policy: camera=(), geolocation=(), microphone=(self)`, and `Content-Security-Policy-Report-Only`) in `next.config.ts`. Any route returning `image/svg+xml` (e.g., `/api/artwork`) must include `X-Content-Type-Options: nosniff` and `Content-Security-Policy: default-src 'none'; sandbox`.
- **Firestore Security Rules**: Never allow unauthenticated `create` on public collections/subcollections — require `isAuthenticated()` and use transparent Firebase Anonymous Auth (`signInAnonymously`) on the client when frictionless guest writes are needed. Validate every item in bounded option arrays and enforce derived fields (e.g., `percentage`) in rules.
- **Vercel Firewall (Hobby Plan)**: Hobby allows at most 1 active `rate_limit` rule — prioritize the highest-cost endpoint (`POST /api/voice-agent`). Always stage rules in `log` mode first, show `vercel firewall diff`, and never run `vercel firewall publish` without explicit user approval. On Windows PowerShell 5.1, escape double quotes (`\"`) inside `--condition` JSON arguments.
