---
title: "Stacks"
description: "Nine technology groups. --technologies installs every skill in a group."
sidebar:
  order: 6
---

`--technologies` installs every skill for a `technology`. The catalog has no ids beyond these nine.

```bash
npx --yes @kiyameh/crucible-cli install --agent cursor --technologies react,typescript --yes
```

| `technology` | Skills |
| --- | --- |
| `astro` | `astro-component`, `astro-conventions`, `astro-page`, `testing-astro-components`, `testing-astro-pages` |
| `css` | `css-conventions`, `css-modules` |
| `firebase` | 15 third-party skills (table below). `xcode-project-setup` belongs in this group. |
| `mongodb` | 9 third-party skills. |
| `next` | 7 third-party Next.js skills. |
| `react` | `composition-patterns`, `react-best-practices`, `react-conventions`, `react-native-skills`, `react-view-transitions` |
| `tailwind` | `tailwind-design-system` (third_party) |
| `typescript` | `typescript-conventions` |
| `vercel` | `deploy-to-vercel`, `vercel-cli-with-tokens`, `vercel-optimize` |

None of these skills declare deps on others.

## firebase (third_party)

Pin `6bacac6710…`. Ids: `extension-to-functions-codebase`, `firebase-ai-logic-basics`, `firebase-analytics`, `firebase-app-hosting-basics`, `firebase-auth-basics`, `firebase-basics`, `firebase-crashlytics`, `firebase-data-connect`, `firebase-firestore`, `firebase-hosting-basics`, `firebase-remote-config-basics`, `firebase-security-rules-auditor`, `firebase-ssr`, `firestore-rules-creation`, `xcode-project-setup`.

## mongodb (third_party)

Pin `8ac2ad547e…`. Ids: `mongodb`, `mongodb-atlas-stream-processing`, `mongodb-connection`, `mongodb-mcp-setup`, `mongodb-natural-language-querying`, `mongodb-qe-size-estimation`, `mongodb-query-optimizer`, `mongodb-schema-design`, `mongodb-search-and-ai`.

## next (third_party)

Pin `b1679ee0ad…`. Ids: `next-bundle-optimizer`, `next-cache-components-adoption`, `next-cache-components-optimizer`, `next-dev-loop`, `next-partial-prefetching-adoption`, `next-partial-prefetching-optimizer`, `next-performance`.

## vercel (third_party)

Pin `18e8440f8e…` (`vercel-labs`). Ids: `deploy-to-vercel`, `vercel-cli-with-tokens`, `vercel-optimize`.

Third-party is fetched at the pin, not at HEAD. A failure does not abort the rest.

Next: [Skills](/harness/skills) · [Install](/cli/install)
