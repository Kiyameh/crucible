**Distribution:** Ship by pushing `main` to GitHub. npx clones that repo. Do not `npm publish`.

**Install payload:** Root package `files` include `cli/dist`, `cli/catalog`, and `template/`. `prepare` runs `npm --prefix cli install` so the bin is compiled.
