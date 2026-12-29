# Security Policy

## Supported Versions

| Version | Supported |
| ------- | --------- |
| `1.x` (`main`) | Yes |

## Reporting a Vulnerability or Accidental Data Leak

This project is a purely client-side static visualization template and local Markdown scanner with no backend server, no telemetry upload, and no credential storage.

If you discover a security vulnerability (for example, XSS in Markdown/label rendering, unsafe URL handling, or a bypass in `scripts/check_zero_leak.py`) or an accidental sensitive-data exposure:

1. **Do not open a public issue** containing exploit details or sensitive strings.
2. Report it privately via **GitHub Security Advisories** on this repository (`Security` -> `Report a vulnerability`), or via the maintainer contact channels listed on [https://learn.l2k.tech/about/](https://learn.l2k.tech/about/).
3. Include minimal reproduction steps, affected file paths, and impact assessment.

We aim to acknowledge reports within **72 hours** and provide a fix or mitigation plan as quickly as possible.

## Zero-Leak Best Practices for Custom Vaults

Before publishing a static build generated from your own Obsidian vault:

1. Add any personal or organizational terms to a local gitignored `.zero-leak.local.txt` file (or pass `--blocklist <path>` / `ZERO_LEAK_BLOCKLIST_FILE`).
2. Run `npm run check:leak` before committing or deploying `dist/`.
3. Never commit `.env*`, API keys, private IP addresses, or private vault notes to a public repository.
