import joblib
import pytest
from fastapi.testclient import TestClient
from sklearn.linear_model import LogisticRegression

from app.model import build_pipeline

TEXTS = [
    "loved it, wonderful and moving",
    "a wonderful, beautiful story",
    "loved the characters, wonderful",
    "boring and awful, hated it",
    "awful pacing, boring plot",
    "hated the ending, awful",
    "it was okay, average",
    "okay but average, fine",
    "average book, it was fine",
]
LABELS = ["positive"] * 3 + ["negative"] * 3 + ["neutral"] * 3


@pytest.fixture
def models_dir(tmp_path):
    """A tiny trained model, so tests never depend on the real model file."""
    pipeline = build_pipeline(LogisticRegression()).set_params(tfidf__min_df=1, tfidf__max_df=1.0)
    pipeline.fit(TEXTS, LABELS)
    version_dir = tmp_path / "sentiment-test"
    version_dir.mkdir()
    joblib.dump(pipeline, version_dir / "model.joblib")
    return tmp_path


@pytest.fixture
def client(models_dir, monkeypatch):
    monkeypatch.setenv("MODELS_DIR", str(models_dir))
    from app.main import app

    with TestClient(app) as test_client:
        yield test_client
