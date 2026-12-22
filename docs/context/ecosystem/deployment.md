**Distribution:** Ship by publishing the two CLIs to the public npm scope `@kiyameh`. Do not `npm publish` the workspace root or the Harness package. Git still hosts source; npx git `#path:packages/client` / `#path:packages/white-room` is fallback, not the default.

**Install payload:** Client `files` are `dist` and `catalog`. White Room `files` are `dist` and `tree`. Client `harnessRef` names the git remote, ref, and `packages/harness`. Root `prepare` installs and builds both CLIs.
