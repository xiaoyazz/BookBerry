# Data

BookBerry uses two datasets:

| Dataset                            | Where                 | Committed?                                                                      |
| ---------------------------------- | --------------------- | ------------------------------------------------------------------------------- |
| Synthetic demo data                | `samples/`            | Yes. Invented, labeled `synthetic`. See [samples/README.md](samples/README.md). |
| Amazon Reviews 2023 (Books subset) | `raw/` → `processed/` | No. Downloaded by script.                                                       |

## Amazon Reviews 2023

Source: Yupeng Hou, Jiacheng Li, Zhankui He, An Yan, Xiusi Chen, Julian McAuley. _Bridging Language and Items for Retrieval and Recommendation._ arXiv:2403.03952, 2024. https://amazon-reviews-2023.github.io/

**License:** The dataset is published for research without an explicit license. Its maintainers have said they are not in a position to assign one. BookBerry uses it as a non-commercial portfolio project with attribution. The raw and processed files are never committed or redistributed; anyone running the project downloads them from the original source.

### Pipeline

```bash
python data/scripts/download_amazon.py     # 1. stream source files once, save a subset to raw/
python data/scripts/process_amazon.py      # 2. clean, dedupe, drop personal data, write processed/
(cd ml-service && python -m training.recommend --data ../data/processed)  # 2b. similar books
cd backend && npm run db:import -- ../data/processed   # 3. import into Postgres, queue analysis
```

**1. Download** (`download_amazon.py`). The source files are about 15 GB (book metadata) and 20 GB (reviews), so they are streamed, never stored in full. The script keeps the 30 most-rated English books with a cover and description in each of 10 genres, then a random sample (fixed seed) of up to 150 reviews per book. Random sampling keeps each book's rating distribution representative. Dropped connections resume where they stopped.

**2. Process** (`process_amazon.py`):

- Decodes HTML, keeps paragraph breaks, removes markup.
- Rejects reviews with an invalid rating, empty text, or an unknown book.
- Removes duplicates: the same reviewer reviewing the same book twice, and identical text posted twice for one book.
- Drops personal identifiers. Reviewer ids are never written out. Each review gets a hashed id built from reviewer, book, and time, so it cannot be used to link one reviewer's reviews.
- Writes `processed/report.json` and fails if read ≠ rejected + duplicates + kept.

**3. Import** (`backend/scripts/import-data.ts`). Idempotent upsert into Postgres with its own reconciliation report, then publishes analysis jobs to Pub/Sub.
