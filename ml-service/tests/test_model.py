import pandas as pd
import pytest

from app.model import clean_text, label_from_rating, load_model
from training.train import split_by_book


def test_clean_text_removes_markup_and_normalizes():
    raw = "Great&nbsp;read!<br /><br />See https://example.com/x   NOW"
    assert clean_text(raw) == "great read! see now"


@pytest.mark.parametrize(("rating", "label"), [(1, "negative"), (2, "negative"), (3, "neutral"), (4, "positive"), (5, "positive")])
def test_label_from_rating(rating, label):
    assert label_from_rating(rating) == label


def test_split_by_book_never_shares_a_book_between_splits():
    df = pd.DataFrame({"bookSourceId": [f"book-{i % 40}" for i in range(400)], "text": "x", "label": "positive"})

    train, val, test = split_by_book(df)

    books = [set(part["bookSourceId"]) for part in (train, val, test)]
    assert not books[0] & books[1] and not books[0] & books[2] and not books[1] & books[2]
    assert len(train) + len(val) + len(test) == len(df)


def test_load_model_picks_newest_version_and_rejects_unknown(models_dir):
    (models_dir / "sentiment-older").mkdir()  # No model file, so it is ignored.

    version, _ = load_model(models_dir)
    assert version == "sentiment-test"
    with pytest.raises(FileNotFoundError):
        load_model(models_dir, "sentiment-missing")
