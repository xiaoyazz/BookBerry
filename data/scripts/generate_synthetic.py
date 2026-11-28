"""Generate a small, clearly labeled SYNTHETIC dataset for tests and first-run demos.

Every book and review is invented. Records carry `"source": "synthetic"` so the app can
label them, and they must never be presented as real reader reviews.

Usage: python data/scripts/generate_synthetic.py
"""

import json
import random
from datetime import datetime, timedelta, timezone
from pathlib import Path

SEED = 42
BOOK_COUNT = 40
OUT_DIR = Path(__file__).resolve().parents[1] / "samples"

GENRES = [
    "Fantasy", "Science Fiction", "Mystery", "Romance", "Literary Fiction",
    "Historical Fiction", "Thriller", "Young Adult", "Horror", "Nonfiction",
]
TITLE_ADJECTIVES = ["Glass", "Silent", "Hollow", "Last", "Crimson", "Northern", "Paper", "Iron", "Quiet", "Wild"]
TITLE_NOUNS = ["Orchard", "Lighthouse", "Kingdom", "Archive", "River", "Harbor", "Garden", "Signal", "Crown", "Station"]
FIRST_NAMES = ["Mara", "Elias", "Noor", "Tobias", "Ines", "Rafael", "Hana", "Silas", "Leona", "Quinn"]
LAST_NAMES = ["Calloway", "Ashdown", "Merrow", "Okafor", "Lindqvist", "Varga", "Sato", "Pellham", "Reyes", "Holt"]

# Short opinions about the aspects the app later analyzes.
PHRASES = {
    "positive": [
        "The plot kept me guessing until the very end.",
        "The characters felt real and I cared about every one of them.",
        "The writing style is beautiful without being showy.",
        "The pacing was perfect; I finished it in two days.",
        "The ending was satisfying and earned.",
        "The world-building is rich and easy to get lost in.",
        "It moved me to tears more than once.",
    ],
    "neutral": [
        "The plot was fine, if a little predictable.",
        "Some characters were memorable, others less so.",
        "The writing is clean but not especially memorable.",
        "The middle section dragged a bit, but it picked up.",
        "The ending was okay, though I expected more.",
        "The setting is interesting but could have been explored more.",
        "An enjoyable read, but not one I will think about often.",
    ],
    "negative": [
        "The plot fell apart in the second half.",
        "I could not connect with any of the characters.",
        "The prose felt clunky and overwritten.",
        "The pacing was painfully slow.",
        "The ending felt rushed and unearned.",
        "The world-building was confusing and thin.",
        "It left me completely cold.",
    ],
}
REVIEW_TITLES = {
    "positive": ["Loved it", "A new favorite", "Highly recommend", "Wonderful read"],
    "neutral": ["It was okay", "Mixed feelings", "Decent", "Not bad"],
    "negative": ["Disappointing", "Not for me", "Could not finish", "Expected more"],
}


def sentiment_for(rating: int) -> str:
    if rating <= 2:
        return "negative"
    if rating == 3:
        return "neutral"
    return "positive"


def make_books(rng: random.Random) -> list[dict]:
    titles = rng.sample([f"The {a} {n}" for a in TITLE_ADJECTIVES for n in TITLE_NOUNS], BOOK_COUNT)
    books = []
    for i, title in enumerate(titles, start=1):
        genres = rng.sample(GENRES, k=rng.choice([1, 2]))
        books.append({
            "sourceId": f"syn-book-{i:03d}",
            "source": "synthetic",
            "title": title,
            "author": f"{rng.choice(FIRST_NAMES)} {rng.choice(LAST_NAMES)}",
            "description": f"A synthetic {genres[0].lower()} novel created for demo purposes.",
            "genres": genres,
            "publishedYear": rng.randint(1995, 2024),
        })
    return books


def make_reviews(rng: random.Random, books: list[dict]) -> list[dict]:
    start = datetime(2019, 1, 1, tzinfo=timezone.utc)
    reviews = []
    for book in books:
        # Each book has its own typical rating so averages differ between books.
        quality = rng.uniform(2.0, 4.8)
        for _ in range(rng.randint(15, 80)):
            rating = min(5, max(1, round(rng.gauss(quality, 1.0))))
            # Text usually matches the rating, but not always, like real reviews.
            mood = sentiment_for(rating) if rng.random() < 0.85 else rng.choice(list(PHRASES))
            text = " ".join(rng.sample(PHRASES[mood], k=rng.randint(2, 4)))
            reviews.append({
                "sourceId": f"syn-review-{len(reviews) + 1:05d}",
                "bookSourceId": book["sourceId"],
                "rating": rating,
                "title": rng.choice(REVIEW_TITLES[mood]),
                "text": text,
                "reviewedAt": (start + timedelta(days=rng.randint(0, 6 * 365))).isoformat(),
                "helpfulVotes": rng.choice([0, 0, 0, 1, 2, 5, 12]),
                "verifiedPurchase": rng.random() < 0.7,
            })
    return reviews


def write_jsonl(path: Path, rows: list[dict]) -> None:
    with path.open("w", encoding="utf-8") as f:
        for row in rows:
            f.write(json.dumps(row, ensure_ascii=False) + "\n")


def main() -> None:
    rng = random.Random(SEED)
    books = make_books(rng)
    reviews = make_reviews(rng, books)
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    write_jsonl(OUT_DIR / "books.jsonl", books)
    write_jsonl(OUT_DIR / "reviews.jsonl", reviews)
    print(f"Wrote {len(books)} books and {len(reviews)} reviews to {OUT_DIR}")


if __name__ == "__main__":
    main()
