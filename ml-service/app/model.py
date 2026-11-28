"""Sentiment model: text cleaning, labels, pipeline construction, and loading.

Training and serving both import from here, so preprocessing can never drift between them.
"""

import html
import re
from pathlib import Path

import joblib
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.pipeline import Pipeline

LABELS = ("negative", "neutral", "positive")

_TAGS = re.compile(r"<[^>]+>")
_URLS = re.compile(r"https?://\S+")
_SPACE = re.compile(r"\s+")


def clean_text(text: str) -> str:
    """Normalize review text: decode HTML entities, drop tags and URLs, collapse whitespace, lowercase."""
    text = html.unescape(text)
    text = _TAGS.sub(" ", text)
    text = _URLS.sub(" ", text)
    return _SPACE.sub(" ", text).strip().lower()


def label_from_rating(rating: int) -> str:
    """Weak label from a star rating. Ratings are only ever labels, never model inputs."""
    if rating <= 2:
        return "negative"
    if rating == 3:
        return "neutral"
    return "positive"


def build_pipeline(classifier) -> Pipeline:
    vectorizer = TfidfVectorizer(
        preprocessor=clean_text,
        ngram_range=(1, 2),  # Bigrams keep phrases like "not good" together.
        min_df=2,
        max_df=0.9,
        sublinear_tf=True,
        max_features=100_000,
    )
    return Pipeline([("tfidf", vectorizer), ("classifier", classifier)])


def load_model(models_dir: Path, version: str | None = None) -> tuple[str, Pipeline]:
    """Load a model version, or the newest one (versions sort by name, which starts with a date)."""
    versions = sorted(p.name for p in models_dir.iterdir() if (p / "model.joblib").exists())
    if not versions:
        raise FileNotFoundError(f"No trained models in {models_dir}. Run training/train.py first.")
    version = version or versions[-1]
    if version not in versions:
        raise FileNotFoundError(f"Model version {version!r} not found in {models_dir}")
    return version, joblib.load(models_dir / version / "model.joblib")
