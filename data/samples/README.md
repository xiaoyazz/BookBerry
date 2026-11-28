# Synthetic sample data

**Everything in this folder is invented.** These books, authors, and reviews are not real and must never be presented as real reader opinions. Each record has `"source": "synthetic"`.

The data exists so the app, tests, and demos work without downloading a real dataset.

Regenerate it (same output every time, fixed seed):

```bash
python3 data/scripts/generate_synthetic.py
```

## Format

`books.jsonl`, one book per line:

| Field | Type |
|---|---|
| `sourceId` | string, unique |
| `source` | `"synthetic"` or `"amazon_2023"` |
| `title` | string |
| `author`, `description`, `coverUrl` | string, optional |
| `genres` | string[] |
| `publishedYear` | number, optional |

`reviews.jsonl`, one review per line:

| Field | Type |
|---|---|
| `sourceId` | string, unique |
| `bookSourceId` | `sourceId` of the book |
| `rating` | integer 1–5 |
| `title` | string, optional |
| `text` | string |
| `reviewedAt` | ISO 8601 date |
| `helpfulVotes` | integer |
| `verifiedPurchase` | boolean |

Reviews contain no reviewer identifiers.
