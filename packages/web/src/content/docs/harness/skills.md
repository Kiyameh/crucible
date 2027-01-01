---
title: "Skills"
description: "Procedures the agent runs. Selected skills pull their dependency closure."
sidebar:
  order: 3
---

A skill is a procedure (`SKILL.md`) that the agent runs on request. The CLI installs the chosen ones and the dependency closure.

The catalog lists 87 skills: 51 first-party in `packages/harness` and 36 third-party by pin.

Unknown names in flags: warn and continue.

## Origins

| `origin.kind` | Where it lives | `propose` |
| --- | --- | --- |
| `own` | `packages/harness` | yes |
| `inspired_by` | `packages/harness` | yes |
| `third_party` | remote at the catalog pin | no |

Inspired first-party: `accessibility-guidelines`, `test-driven-development`, `testing-best-practices`, `triage`, `composition-patterns`, `react-best-practices`, `react-native-skills`, `react-view-transitions`, `typescript-conventions`, `wait-what`, `write-for-humans`. The remaining first-party is `own`.

Third-party remotes: `vercel-labs/agent-skills`, `firebase/agent-skills`, `mongodb/agent-skills`, `vercel/next.js`, `wshobson/agents`.

A third-party fetch that fails enters `failed[]`. The rest of the apply continues.

## concept

| id | job | deps |
| --- | --- | --- |
| `conceptualize` | Bring a vague idea down to shared clarity. | `grill-me` |
| `research` | Investigate a topic with docs, code, web, and inputs. | `context-store`, `knowledge-store`, `specs-store`, `technical-web-research` |
| `to-context` | Store decided conventions in `docs/context/`. | `context-store` |
| `to-knowledge` | Store vocabulary and ADRs in `docs/`. | `knowledge-store` |
| `to-spec` | Synthesize the conversation into a spec. | `specs-store` |

## design

| id | job | deps |
| --- | --- | --- |
| `design-interface` | Design UI with web-design-guidelines and WCAG AA a11y. | `web-design-guidelines`, `accessibility-guidelines`, `context-store` |
| `domain-modeling` | Sharpen the domain model (glossary/ADR). | `knowledge-store` |

## config

| id | job | deps |
| --- | --- | --- |
| `setup-harness` | Install the harness via CLI / wizard. | — |
| `validate-harness` | Validate format of skills, docs, and rules. | — |

## development

| id | job | deps |
| --- | --- | --- |
| `implement` | Implement work from spec/issues. | `specs-store`, `test-driven-development`, `code-review` |
| `diagnose` | Diagnosis loop for hard bugs. | `knowledge-store`, `specs-store`, `context-store`, `testing-best-practices`, `test-driven-development` |
| `code-review` | Review a diff against Standards and Spec. | `specs-store`, `context-store` |
| `triage` | Evaluate raw issues; escalate to spec or briefs. | `specs-store`, `to-spec` |
| `retro` | Session retrospective: friction and gaps. | `write-for-agents`, `context-store`, `knowledge-store` |

## validation

| id | job | deps |
| --- | --- | --- |
| `validate-code-quality` | Discover and run lint, format, test, typecheck. | `context-store` |
| `audit-testing` | Audit tests against testing-best-practices. | `testing-best-practices`, `context-store`, `specs-store`, `knowledge-store` |
| `audit-accessibility` | Audit views against WCAG 2.1 AA. | `accessibility-guidelines`, `context-store` |

## distribution

| id | job | deps |
| --- | --- | --- |
| `git-commit` | Semantic commit. | — |
| `git-create-branch` | Create a branch. | — |
| `git-merge-branch` | Merge branches. | — |
| `git-split-in-commits` | Split uncommitted work into atomic commits. | `git-commit` |
| `deploy-patch` | Patch release after quality and a clean tree. | `validate-code-quality`, `git-commit` |
| `deploy-minor` | Minor release after quality and a clean tree. | `validate-code-quality`, `git-commit` |
| `update-npm` | Publish the CLI or White Room to npm `@kiyameh`. | `git-commit` |

`update-npm` publishes packages from this monorepo. It is not a generic consumer flow.

## core (transversal)

| id | job | deps |
| --- | --- | --- |
| `naming-conventions` | Name files, vars, components, URLs, tests. | — |
| `accessibility-guidelines` | Lightweight WCAG AA guide for UI. | — |
| `testing-best-practices` | Durable tests at public seams. | — |
| `test-driven-development` | Red→Green TDD on vertical seams. | `testing-best-practices`, `knowledge-store`, `context-store`, `specs-store` |
| `web-design-guidelines` | Review UI against Web Interface Guidelines (third_party). | — |

## documentation (transversal)

| id | job | deps |
| --- | --- | --- |
| `context-store` | Adapter and format for `docs/context/`. | — |
| `knowledge-store` | Adapter and format for GLOSSARY + `docs/adr/`. | — |
| `specs-store` | Adapter and format for `docs/specs/`. | — |
| `handoff` | Compact the conversation for another agent. | `specs-store`, `knowledge-store`, `context-store` |

## tools (transversal)

| id | job | deps |
| --- | --- | --- |
| `grill-me` | Interrogate a plan or decision until it is clear. | — |
| `technical-web-research` | Verify APIs, errors, or options against versions. | — |
| `write-for-agents` | Write text for agents. | — |
| `write-for-devs` | Brief prose for engineers. | — |
| `write-for-humans` | Humanize ES/EN prose. | — |
| `wait-what` | Re-pitch the last message that did not land. | `knowledge-store` |

## stack (transversal)

Stack skills group by `technology`. `--technologies` installs the whole group. Listed in [Stacks](/harness/stacks).

First-party requires `metadata.category` equal to the first path segment.

Next: [Rules](/harness/rules) · [Stores](/harness/stores) · [Contribute](/harness/contribute)
