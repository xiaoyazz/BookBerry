# AI-Assisted Development

I built BookBerry with Claude Code, an AI coding agent, as the implementer. I set the goals, made the product and architecture decisions, and reviewed each phase. This document records how that worked, what the agent got wrong, and how the problems were caught.

## How the work was organized

1. **Spec review before code.** I started with a long project spec. Before any code, I asked the agent to review it. It flagged real issues: the scope was too large for a project meant to be "simple", it named services with little value (Azure Monitor, Blob Storage), the retrieval design was vague, the LLM costs were unbounded, and the dataset license was unclear. We trimmed the scope before starting.
2. **Decisions stayed with me.** Hosting (Firebase + Cloud Run instead of Azure or AWS), the database (Neon), using the Amazon dataset despite its unclear license, and dropping the Gemini features were my calls. The agent laid out the options and costs and asked before anything paid, destructive, or architectural.
3. **Phases with a gate.** Six phases were planned in [PLAN.md](../PLAN.md). Each ended with tests, builds, a check in a real browser, notes in [decisions.md](decisions.md), and my review before committing.
4. **Small, plain commits** under my name, one line each.

## What was caught and fixed

These are mistakes in generated code or wrong assumptions, how each was found, and the fix.

| Problem                                                                                | How it was caught                                                   | Fix                                                                                                        |
| -------------------------------------------------------------------------------------- | ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `prisma init` added AI-agent skill files to the repo                                   | Reviewing generated files                                           | Deleted them before the first commit                                                                       |
| The newest TypeScript (7) is not supported by ts-jest or typescript-eslint             | Checking peer dependencies before installing                        | Backend pinned to TypeScript 6.0                                                                           |
| Database tests failed only under Jest                                                  | A failing health test, then a minimal reproduction                  | Prisma 7 loads code with dynamic `import()`, which Jest blocks; tests run with `--experimental-vm-modules` |
| Request logs included every header                                                     | Reading container logs                                              | Logs keep only method, URL, and status                                                                     |
| A test helper lost its providers on re-render                                          | Test failure                                                        | Render with a `wrapper` instead of a parent element                                                        |
| A missing book showed "Loading…" before "Not found"                                    | Checking it in the browser                                          | Retry only network and server errors, not 4xx                                                              |
| Mobile filters cut off their text                                                      | Testing at phone width                                              | Filters wrap onto two rows                                                                                 |
| Reading the first part of the 20 GB review file gave 1–2 reviews per book              | Probing 100 MB samples before committing to a design                | The file is ordered by reviewer; switched to streaming both files once with per-book reservoir sampling    |
| pandas would turn ASINs like `0701169850` into numbers and convert `timestamp` columns | Knowing the library's defaults, then a deprecation warning          | Disabled type inference when reading JSON                                                                  |
| The ML service could not bind port 8000                                                | Docker error                                                        | Another local project used it; moved to 8001 instead of touching that container                            |
| nginx returned 502 for every API call after a backend restart                          | The error state showed up in the browser                            | nginx cached the old container IP; it now re-resolves through Docker DNS                                   |
| The same book appeared as several editions                                             | Inspecting processed data and recommendations                       | Editions merged by main title; the model was retrained, since editions could cross train/test splits       |
| Recommendation reasons included words from the title                                   | Reading the explanations on a real book page                        | Titles split on spaces kept punctuation ("Train:"); now split into words with a regex                      |
| Chart colors failed accessibility checks                                               | Running a palette validator instead of choosing by eye              | Stronger green, and a lighter gray in dark mode that red-blind readers can tell from red                   |
| The chart library made the main bundle over 500 kB                                     | Build warning                                                       | Chart pages load on demand                                                                                 |
| The production push endpoint had no authentication                                     | Planned as a known gap in Phase 3 and kept on the Phase 6 checklist | Tokens are verified, and the backend refuses to start in production without the settings                   |

## Where judgment mattered

- **Honest metrics.** The model's 89.5% accuracy sounds strong until you see that always guessing "positive" scores 86.8%. The model report leads with that comparison and with macro F1, and states plainly that neutral reviews are handled poorly.
- **Leakage.** Splitting by book rather than by review, removing duplicate texts, and merging editions before splitting were deliberate choices. When edition merging changed, the model was retrained and the before and after numbers were both recorded.
- **Synthetic data is always labeled.** The sample dataset is invented and marked so at the source, in the database, and in the UI.
- **Cost control.** Everything runs locally for free. Paid services were never provisioned. The Gemini features were dropped partly because free-tier limits were too low for a reliable demo.
- **Checking external facts.** Package versions, model names, free-tier limits, and emulator features were looked up rather than assumed. One assumption that sources disagreed on (whether the Pub/Sub emulator supports dead-letter topics) was tested directly.

## What was not verified

- The deployment guide and deploy workflow have **not been run**. No cloud resources exist.
- The CI workflow had not yet run on GitHub when this was written.
- The dataset's license is unclear. The project uses it with attribution, for non-commercial purposes, without redistributing it.
