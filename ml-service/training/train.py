"""Train and evaluate the review sentiment model.

- Labels come from star ratings (weak labels); ratings are never used as features.
- Train/validation/test splits are grouped by book, so no book appears in two splits.
  Otherwise the model could score well by memorizing book-specific words.
- Logistic Regression and Naive Bayes are tuned on validation, compared on test, and the
  best on validation is saved. Test metrics are computed once, after model selection.

Usage (from ml-service/): python -m training.train --data ../data/processed/reviews.jsonl
"""

import argparse
import json
from datetime import datetime, timezone
from pathlib import Path

import joblib
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, confusion_matrix, f1_score, precision_recall_fscore_support
from sklearn.model_selection import GroupShuffleSplit
from sklearn.naive_bayes import ComplementNB

from app.model import LABELS, build_pipeline, clean_text, label_from_rating

SEED = 42

CANDIDATES = {
    "logistic_regression": [
        LogisticRegression(C=c, class_weight="balanced", max_iter=3000, random_state=SEED) for c in (0.5, 2.0, 8.0)
    ],
    # Complement NB is the Naive Bayes variant designed for imbalanced text classes.
    "naive_bayes": [ComplementNB(alpha=a) for a in (0.1, 0.5, 1.0)],
}


def load_reviews(path: Path) -> tuple[pd.DataFrame, dict]:
    df = pd.read_json(path, lines=True)[["text", "rating", "bookSourceId"]]
    loaded = len(df)
    df["clean"] = df["text"].map(clean_text)
    df = df[df["clean"] != ""]
    non_empty = len(df)
    # Identical texts across splits would leak test answers into training.
    df = df.drop_duplicates(subset="clean")
    df["label"] = df["rating"].map(label_from_rating)
    counts = {"loaded": loaded, "emptyRemoved": loaded - non_empty, "duplicatesRemoved": non_empty - len(df)}
    return df.reset_index(drop=True), counts


def split_by_book(df: pd.DataFrame, test_size: float = 0.15, val_size: float = 0.15):
    """Return train, validation, and test frames with no book shared between them."""
    outer = GroupShuffleSplit(n_splits=1, test_size=test_size, random_state=SEED)
    rest_idx, test_idx = next(outer.split(df, groups=df["bookSourceId"]))
    rest, test = df.iloc[rest_idx], df.iloc[test_idx]

    inner = GroupShuffleSplit(n_splits=1, test_size=val_size / (1 - test_size), random_state=SEED)
    train_idx, val_idx = next(inner.split(rest, groups=rest["bookSourceId"]))
    return rest.iloc[train_idx], rest.iloc[val_idx], test


def evaluate(y_true, y_pred) -> dict:
    precision, recall, f1, support = precision_recall_fscore_support(
        y_true, y_pred, labels=LABELS, zero_division=0
    )
    return {
        "accuracy": round(accuracy_score(y_true, y_pred), 4),
        "macroF1": round(f1_score(y_true, y_pred, labels=LABELS, average="macro", zero_division=0), 4),
        "perClass": {
            label: {"precision": round(p, 4), "recall": round(r, 4), "f1": round(f, 4), "support": int(s)}
            for label, p, r, f, s in zip(LABELS, precision, recall, f1, support)
        },
        "confusionMatrix": {"labels": list(LABELS), "matrix": confusion_matrix(y_true, y_pred, labels=LABELS).tolist()},
    }


def describe(frame: pd.DataFrame) -> dict:
    return {"reviews": len(frame), "books": frame["bookSourceId"].nunique(), **frame["label"].value_counts().to_dict()}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--data", type=Path, default=Path("../data/processed/reviews.jsonl"))
    parser.add_argument("--out", type=Path, default=Path("models"))
    parser.add_argument("--version", default=f"sentiment-{datetime.now(timezone.utc):%Y%m%d-%H%M}")
    args = parser.parse_args()

    df, cleaning = load_reviews(args.data)
    train, val, test = split_by_book(df)
    print(f"Reviews: {len(df):,} | train {len(train):,} | validation {len(val):,} | test {len(test):,}")

    # 1. Tune each model family on the validation set.
    validation, best = [], {}
    for family, classifiers in CANDIDATES.items():
        for classifier in classifiers:
            pipeline = build_pipeline(classifier).fit(train["text"], train["label"])
            score = f1_score(val["label"], pipeline.predict(val["text"]), average="macro")
            params = {k: v for k, v in classifier.get_params().items() if k in ("C", "alpha")}
            validation.append({"model": family, "params": params, "macroF1": round(score, 4)})
            print(f"  validation {family} {params}: macro F1 {score:.4f}")
            if family not in best or score > best[family][0]:
                best[family] = (score, classifier)

    # 2. Refit the best of each family on train + validation and score once on test.
    train_val = pd.concat([train, val])
    results, fitted = {}, {}
    for family, (_, classifier) in best.items():
        fitted[family] = build_pipeline(classifier).fit(train_val["text"], train_val["label"])
        results[family] = evaluate(test["label"], fitted[family].predict(test["text"]))
        print(f"  test {family}: accuracy {results[family]['accuracy']}, macro F1 {results[family]['macroF1']}")

    # Context: always predicting the most common class.
    majority = train_val["label"].mode()[0]
    baseline = evaluate(test["label"], [majority] * len(test))

    chosen = max(best, key=lambda family: best[family][0])
    out_dir = args.out / args.version
    out_dir.mkdir(parents=True, exist_ok=False)
    joblib.dump(fitted[chosen], out_dir / "model.joblib", compress=3)

    metrics = {
        "version": args.version,
        "trainedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "chosenModel": chosen,
        "selection": "highest validation macro F1",
        "labeling": "1-2 stars negative, 3 neutral, 4-5 positive (weak labels)",
        "cleaning": cleaning,
        "splits": {"train": describe(train), "validation": describe(val), "test": describe(test)},
        "validation": validation,
        "test": {**results, "majorityBaseline": {"predicts": majority, **baseline}},
    }
    (out_dir / "metrics.json").write_text(json.dumps(metrics, indent=2) + "\n")
    print(f"Saved {chosen} to {out_dir}")


if __name__ == "__main__":
    main()
