# Security notes

- Backup/device code is a capability: anyone with it can access that synced data. Prefer accounts; warn before sharing codes.
- Session tokens in web storage rely on strict CSP and escaped rendering. Keep html: helpers icon-only; audit user-derived interpolations.
- Service worker: run `node tools/check-sw-shell.mjs` before release; bump CACHE when shell files change.
