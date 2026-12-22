**Product:** This repo is a three-package workspace: Client (harness installer), Harness (content the Client fetches by pin), White Room (dashboard installer). The root is not an npx product.

**Canonical remote:** [github.com/Kiyameh/crucible](https://github.com/Kiyameh/crucible). Do not treat a fork or a local path as the public install source unless the user says so.

**npm:** Client and White Room are public-scope packages (`@kiyameh/crucible`, `@kiyameh/crucible-white-room`). The Harness package stays private and unpublished. Public install is npm; git `#path:packages/…` is fallback for unreleased SHAs.
