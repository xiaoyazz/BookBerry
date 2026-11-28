"""Clean the downloaded Amazon subset into the import format (see data/samples/README.md).

Steps: load -> merge editions -> validate -> remove duplicates -> drop books with too few
reviews -> drop personal identifiers -> normalize -> write.
Ends with a reconciliation report; the script fails if any review is unaccounted for.

Usage: python data/scripts/process_amazon.py
Input: data/raw/amazon_books_{meta,reviews}.jsonl (from download_amazon.py)
Output: data/processed/{books,reviews}.jsonl and report.json
"""

import hashlib
import html
import json
import re
from pathlib import Path

import pandas as pd

DATA_DIR = Path(__file__).resolve().parents[1]
RAW_DIR = DATA_DIR / "raw"
OUT_DIR = DATA_DIR / "processed"
MIN_REVIEWS_PER_BOOK = 10

YEAR = re.compile(r"\b(1[5-9]\d\d|20[0-2]\d)\b")
LINE_BREAK = re.compile(r"<br\s*/?>", re.IGNORECASE)
TAG = re.compile(r"<[^>]+>")
SPACES = re.compile(r"[ \t\r\f\v]+")
BLANK_LINES = re.compile(r"\n\s*\n+")


def clean(text) -> str:
    """Readable plain text: decode entities, keep paragraph breaks, drop other markup."""
    if not isinstance(text, str):
        return ""
    text = LINE_BREAK.sub("\n", html.unescape(text))
    text = SPACES.sub(" ", TAG.sub(" ", text))
    return BLANK_LINES.sub("\n\n", text).strip()


def published_year(details) -> int | None:
    details = details if isinstance(details, dict) else {}
    for key in ("Publication date", "Publisher"):
        match = YEAR.search(str(details.get(key, "")))
        if match:
            return int(match.group())
    return None


def cover_url(images) -> str | None:
    images = images if isinstance(images, list) else []
    main = [i for i in images if i.get("variant") == "MAIN"] or images
    return next((i["large"] for i in main if i.get("large")), None)


def review_id(row) -> str:
    """Stable id that cannot be used to link a reviewer's other reviews."""
    key = f"{row.user_id}|{row.parent_asin}|{row.timestamp}"
    return "amz-" + hashlib.sha256(key.encode()).hexdigest()[:20]


EDITION_WORDS = re.compile(r"\b(a novel|deluxe|edition|anniversary|special|collector'?s|illustrated)\b")


def edition_key(title: str) -> str:
    """Main title, ignoring subtitles and edition notes.

    "Gone Girl: A Novel", "The Girl on the Train (Movie Tie-In)", and "Where the Crawdads
    Sing Deluxe Edition" all match their plain-title editions. Authors are not part of the
    key: Amazon often lists a translator or contributor as the author of one edition.
    Two different books with the same title could merge, an accepted risk for a few
    hundred bestsellers.
    """
    main = re.sub(r"\([^)]*\)|\[[^\]]*\]", " ", title.lower()).split(":")[0]
    main = EDITION_WORDS.sub(" ", main)
    return re.sub(r"[^a-z0-9]+", " ", main).strip()


def process_books(meta: pd.DataFrame) -> tuple[pd.DataFrame, dict[str, str]]:
    """Normalize books and merge editions of the same book into its most-rated edition.

    Returns the books and a mapping from every edition's ASIN to the kept edition's ASIN.
    """
    books = pd.DataFrame(
        {
            "sourceId": meta["parent_asin"],
            "source": "amazon_2023",
            "title": meta["title"].map(clean),
            "author": meta["author"].map(lambda a: a.get("name") if isinstance(a, dict) else None),
            "description": meta["description"].map(lambda d: clean(" ".join(d)) if isinstance(d, list) else None),
            "genres": meta["categories"].map(lambda c: [g for g in c[1:3] if g]),
            "coverUrl": meta["images"].map(cover_url),
            "publishedYear": meta["details"].map(published_year).astype("Int64"),
            "ratingCount": meta["rating_number"],
        }
    )
    books = books[books["title"] != ""].drop_duplicates(subset="sourceId")
    books["edition"] = books["title"].map(edition_key)

    books = books.sort_values("ratingCount", ascending=False)
    kept_for_edition = books.groupby("edition", sort=False)["sourceId"].first()
    edition_of = dict(zip(books["sourceId"], books["edition"].map(kept_for_edition)))

    kept = books.drop_duplicates(subset="edition").drop(columns=["edition", "ratingCount"])
    return kept, edition_of


def process_reviews(raw: pd.DataFrame, book_ids: set[str], min_per_book: int) -> tuple[pd.DataFrame, dict]:
    counts = {"read": len(raw)}
    df = raw.assign(text=raw["text"].map(clean), title=raw["title"].map(clean))

    valid_rating = df["rating"].isin([1, 2, 3, 4, 5])
    counts["invalidRating"] = int((~valid_rating).sum())
    df = df[valid_rating]

    has_text = df["text"] != ""
    counts["emptyText"] = int((~has_text).sum())
    df = df[has_text]

    known_book = df["parent_asin"].isin(book_ids)
    counts["unknownBook"] = int((~known_book).sum())
    df = df[known_book]

    # The same person reviewing the same book twice, or identical text posted twice for one book.
    before = len(df)
    df = df.drop_duplicates(subset=["user_id", "parent_asin"]).drop_duplicates(subset=["parent_asin", "text"])
    counts["duplicates"] = before - len(df)

    # Too few reviews for meaningful analytics.
    per_book = df.groupby("parent_asin")["parent_asin"].transform("size")
    counts["bookTooFewReviews"] = int((per_book < min_per_book).sum())
    df = df[per_book >= min_per_book]

    reviews = pd.DataFrame(
        {
            "sourceId": df.apply(review_id, axis=1),
            "bookSourceId": df["parent_asin"],
            "rating": df["rating"].astype(int),
            "title": df["title"].replace("", None),
            "text": df["text"],
            "reviewedAt": pd.to_datetime(df["timestamp"], unit="ms", utc=True).map(lambda t: t.isoformat()),
            "helpfulVotes": df["helpful_vote"].fillna(0).astype(int),
            "verifiedPurchase": df["verified_purchase"].fillna(False).astype(bool),
        }
    )  # user_id, images, and asin are dropped here and never written out.
    counts["kept"] = len(reviews)
    return reviews, counts


def main() -> None:
    # No type inference: ASINs stay strings (some have leading zeros), timestamps stay epoch ms.
    read = dict(lines=True, dtype=False)
    meta = pd.read_json(RAW_DIR / "amazon_books_meta.jsonl", **read)
    raw_reviews = pd.read_json(RAW_DIR / "amazon_books_reviews.jsonl", **read)

    books, edition_of = process_books(meta)
    # Point reviews of every edition at the kept edition; unknown ASINs become missing.
    raw_reviews["parent_asin"] = raw_reviews["parent_asin"].map(edition_of)
    reviews, counts = process_reviews(raw_reviews, set(books["sourceId"]), MIN_REVIEWS_PER_BOOK)
    books = books[books["sourceId"].isin(reviews["bookSourceId"])]

    accounted = sum(v for k, v in counts.items() if k != "read")
    if accounted != counts["read"]:
        raise SystemExit(f"Reconciliation failed: read {counts['read']}, accounted for {accounted}")

    OUT_DIR.mkdir(exist_ok=True)
    books.to_json(OUT_DIR / "books.jsonl", orient="records", lines=True, force_ascii=False)
    reviews.to_json(OUT_DIR / "reviews.jsonl", orient="records", lines=True, force_ascii=False)
    report = {
        "books": {"read": len(meta), "editionsMerged": len(meta) - len(set(edition_of.values())), "kept": len(books)},
        "reviews": counts,
    }
    (OUT_DIR / "report.json").write_text(json.dumps(report, indent=2) + "\n")

    print(json.dumps(report, indent=2))
    print("Reconciliation OK: every review read is accounted for.")


if __name__ == "__main__":
    main()
