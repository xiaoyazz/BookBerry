"""Download a small subset of the Amazon Reviews 2023 Books dataset.

The source files are large (about 15 GB of book metadata and 20 GB of reviews), so both are
streamed once and only the selected subset is saved:

1. Stream the metadata and pick the most-rated English books per genre.
2. Stream the reviews and keep a random sample of reviews for those books.

Source: Hou et al., "Bridging Language and Items for Retrieval and Recommendation" (2024),
https://amazon-reviews-2023.github.io/ . Raw files are saved to data/raw/, which is never committed.

Usage: python data/scripts/download_amazon.py
"""

import heapq
import json
import random
import re
import sys
import time
from collections import Counter, defaultdict
from pathlib import Path
from urllib.request import Request, urlopen

BASE_URL = "https://huggingface.co/datasets/McAuley-Lab/Amazon-Reviews-2023/resolve/main/raw"
META_URL = f"{BASE_URL}/meta_categories/meta_Books.jsonl"
REVIEWS_URL = f"{BASE_URL}/review_categories/Books.jsonl"
OUT_DIR = Path(__file__).resolve().parents[1] / "raw"

GENRES = [
    "Literature & Fiction",
    "Mystery, Thriller & Suspense",
    "Science Fiction & Fantasy",
    "Romance",
    "Teen & Young Adult",
    "Biographies & Memoirs",
    "History",
    "Self-Help",
    "Business & Money",
    "Children's Books",
]
BOOKS_PER_GENRE = 30
MIN_RATINGS = 500
REVIEWS_PER_BOOK = 150
SEED = 42

ASIN_PATTERN = re.compile(rb'"parent_asin": "([^"]+)"')
RATING_COUNT_PATTERN = re.compile(rb'"rating_number": (\d+)')


def log(message: str) -> None:
    print(f"[{time.strftime('%H:%M:%S')}] {message}", file=sys.stderr, flush=True)


def stream_lines(url: str, max_retries: int = 20):
    """Yield complete lines from a URL, resuming with an HTTP Range request if the connection drops."""
    offset = 0
    retries = 0
    while True:
        try:
            request = Request(url, headers={"Range": f"bytes={offset}-"} if offset else {})
            with urlopen(request, timeout=60) as response:
                for line in response:
                    if not line.endswith(b"\n"):
                        break  # Partial line at a dropped connection; re-read it on resume.
                    offset += len(line)
                    yield line
                else:
                    return
        except OSError as error:
            retries += 1
            if retries > max_retries:
                raise
            log(f"Connection error ({error}); resuming at byte {offset:,} (retry {retries})")
            time.sleep(min(60, 2**retries))


def is_candidate(book: dict) -> bool:
    categories = book.get("categories") or []
    has_cover = any(image.get("large") for image in book.get("images") or [])
    language = (book.get("details") or {}).get("Language", "English")
    return (
        len(categories) > 1
        and categories[1] in GENRES
        and bool(book.get("title"))
        and bool(book.get("description"))
        and has_cover
        and language == "English"
    )


def select_books() -> dict[str, bytes]:
    """Return {parent_asin: raw metadata line} for the most-rated books in each genre."""
    top: dict[str, list] = defaultdict(list)  # genre -> min-heap of (rating_number, asin, line)
    for count, line in enumerate(stream_lines(META_URL), start=1):
        if count % 500_000 == 0:
            log(f"metadata: {count:,} books scanned")
        match = RATING_COUNT_PATTERN.search(line)
        ratings = int(match.group(1)) if match else 0
        if ratings < MIN_RATINGS:
            continue
        book = json.loads(line)
        if not is_candidate(book):
            continue
        heap = top[book["categories"][1]]
        item = (ratings, book["parent_asin"], line)
        if len(heap) < BOOKS_PER_GENRE:
            heapq.heappush(heap, item)
        elif item > heap[0]:
            heapq.heapreplace(heap, item)

    selected = {asin: line for heap in top.values() for _, asin, line in heap}
    log(f"metadata: selected {len(selected)} books from {len(top)} genres")
    return selected


def sample_reviews(asins: set[str]) -> dict[str, list[bytes]]:
    """Reservoir-sample up to REVIEWS_PER_BOOK reviews per book, so each review has an equal chance."""
    rng = random.Random(SEED)
    seen: Counter = Counter()
    samples: dict[str, list[bytes]] = defaultdict(list)
    for count, line in enumerate(stream_lines(REVIEWS_URL), start=1):
        if count % 2_000_000 == 0:
            log(f"reviews: {count:,} scanned, {sum(seen.values()):,} matched")
        match = ASIN_PATTERN.search(line)
        asin = match.group(1).decode() if match else None
        if asin not in asins:
            continue
        seen[asin] += 1
        sample = samples[asin]
        if len(sample) < REVIEWS_PER_BOOK:
            sample.append(line)
        else:
            slot = rng.randrange(seen[asin])
            if slot < REVIEWS_PER_BOOK:
                sample[slot] = line
    log(f"reviews: matched {sum(seen.values()):,}, kept {sum(map(len, samples.values())):,}")
    return samples


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    books = select_books()
    (OUT_DIR / "amazon_books_meta.jsonl").write_bytes(b"".join(books.values()))

    reviews = sample_reviews(set(books))
    (OUT_DIR / "amazon_books_reviews.jsonl").write_bytes(b"".join(line for lines in reviews.values() for line in lines))
    log(f"Saved to {OUT_DIR}")


if __name__ == "__main__":
    main()
