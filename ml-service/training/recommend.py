"""Content-based book recommendations (offline job).

Each pair of books gets a similarity score from three signals:
- description: TF-IDF cosine similarity of title + description
- reviews: TF-IDF cosine similarity of all review text for each book, which captures
  what readers actually talk about ("world building", "slow burn")
- genres: overlap of genre lists (Jaccard)

The top matches per book are written with the shared genres and review terms that
explain them, ready to import into the database.

Usage (from ml-service/): python -m training.recommend --data ../data/processed
"""

import argparse
import re
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from app.model import clean_text

WEIGHTS = {"description": 0.4, "reviews": 0.4, "genres": 0.2}
TOP_K = 6
TERMS_PER_MATCH = 3
WORD = re.compile(r"[a-z0-9]+")


def genre_similarity(genres: list[list[str]]) -> np.ndarray:
    sets = [set(g) for g in genres]
    return np.array([[len(a & b) / len(a | b) if a | b else 0.0 for b in sets] for a in sets])


def recommend(books: pd.DataFrame, reviews: pd.DataFrame, top_k: int = TOP_K) -> pd.DataFrame:
    books = books.reset_index(drop=True)
    descriptions = (books["title"] + ". " + books["description"].fillna("")).map(clean_text)
    review_text = (
        reviews.groupby("bookSourceId")["text"].apply(" ".join).reindex(books["sourceId"]).fillna("").map(clean_text)
    )

    description_tfidf = TfidfVectorizer(stop_words="english", sublinear_tf=True).fit_transform(descriptions)
    # max_df drops words most books share ("book", "read"); min_df drops one-book words like character names.
    review_vectorizer = TfidfVectorizer(
        stop_words="english", ngram_range=(1, 2), min_df=2, max_df=0.5, sublinear_tf=True, max_features=50_000
    )
    review_tfidf = review_vectorizer.fit_transform(review_text)
    terms = review_vectorizer.get_feature_names_out()

    score = (
        WEIGHTS["description"] * cosine_similarity(description_tfidf)
        + WEIGHTS["reviews"] * cosine_similarity(review_tfidf)
        + WEIGHTS["genres"] * genre_similarity(books["genres"].tolist())
    )
    np.fill_diagonal(score, -1)  # A book is never its own recommendation.

    # Reviewers often name the book, its author, or books they compare it to. Those words
    # say nothing about why two books are alike, so they are left out of explanations.
    name_words = [set(WORD.findall(clean_text(f"{b.title} {b.author or ''}"))) for b in books.itertuples()]

    rows = []
    for i, book in books.iterrows():
        for j in np.argsort(-score[i])[:top_k]:
            if score[i, j] <= 0:
                break
            names = name_words[i] | name_words[j]
            shared = review_tfidf[i].multiply(review_tfidf[j]).toarray().ravel()
            ranked = (terms[t] for t in np.argsort(-shared) if shared[t] > 0)
            top_terms = [t for t in ranked if not names & set(WORD.findall(t))][:TERMS_PER_MATCH]
            rows.append(
                {
                    "bookSourceId": book["sourceId"],
                    "similarSourceId": books.at[j, "sourceId"],
                    "score": round(float(score[i, j]), 4),
                    "sharedGenres": [g for g in book["genres"] if g in books.at[j, "genres"]],
                    "sharedTerms": top_terms,
                }
            )
    return pd.DataFrame(rows)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--data", type=Path, default=Path("../data/processed"))
    args = parser.parse_args()

    books = pd.read_json(args.data / "books.jsonl", lines=True, dtype=False)
    reviews = pd.read_json(args.data / "reviews.jsonl", lines=True, dtype=False)
    similar = recommend(books, reviews)
    similar.to_json(args.data / "similar_books.jsonl", orient="records", lines=True, force_ascii=False)
    print(f"Wrote {len(similar)} recommendations for {similar['bookSourceId'].nunique()} books")


if __name__ == "__main__":
    main()
