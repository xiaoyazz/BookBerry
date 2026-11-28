# Sentiment Model

Model version `sentiment-20261128-0535`. All numbers come from [metrics.json](../ml-service/models/sentiment-20261128-0535/metrics.json), written by `ml-service/training/train.py`.

## Data

Amazon Reviews 2023 Books subset: 20,497 reviews of 106 books after cleaning and merging editions (see [data/README.md](../data/README.md)). Training also removed 752 reviews whose text duplicated another review, such as "Great book!", leaving 19,745.

Labels come from star ratings: 1–2 negative, 3 neutral, 4–5 positive. Ratings are not model inputs.

| Split      | Books | Reviews | Positive | Neutral | Negative |
| ---------- | ----: | ------: | -------: | ------: | -------: |
| Train      |    74 |  14,523 |   12,223 |     909 |    1,391 |
| Validation |    16 |   2,432 |    2,127 |     107 |      198 |
| Test       |    16 |   2,790 |    2,422 |     150 |      218 |

Splits are grouped by book: no book appears in more than one split. Editions of the same book are merged before splitting, so a hardcover cannot be in training while its paperback is in test.

## Model selection (validation, macro F1)

| Model                   | Setting     |  Macro F1 |
| ----------------------- | ----------- | --------: |
| Logistic Regression     | C = 0.5     |     0.631 |
| Logistic Regression     | C = 2.0     |     0.632 |
| **Logistic Regression** | **C = 8.0** | **0.643** |
| Complement Naive Bayes  | alpha = 0.1 |     0.597 |
| Complement Naive Bayes  | alpha = 0.5 |     0.380 |
| Complement Naive Bayes  | alpha = 1.0 |     0.332 |

Both use TF-IDF on words and word pairs. The best of each model was refit on train + validation and scored once on the test set.

## Test results

| Model                                |  Accuracy |  Macro F1 |
| ------------------------------------ | --------: | --------: |
| **Logistic Regression (deployed)**   | **0.895** | **0.628** |
| Complement Naive Bayes               |     0.888 |     0.596 |
| Always predict "positive" (baseline) |     0.868 |     0.310 |

Per class, Logistic Regression:

| Class    | Precision | Recall |    F1 | Support |
| -------- | --------: | -----: | ----: | ------: |
| Negative |     0.619 |  0.619 | 0.619 |     218 |
| Neutral  |     0.317 |  0.300 | 0.308 |     150 |
| Positive |     0.954 |  0.957 | 0.955 |   2,422 |

Confusion matrix (rows are true labels, columns are predictions):

|              | Negative | Neutral | Positive |
| ------------ | -------: | ------: | -------: |
| **Negative** |      135 |      37 |       46 |
| **Neutral**  |       38 |      45 |       67 |
| **Positive** |       45 |      60 |    2,317 |

## What the numbers say

- **Accuracy is misleading here.** 87% of test reviews are positive, so always guessing "positive" already scores 0.868. Macro F1 weighs the three classes equally and is the metric used for selection: 0.628 against the baseline's 0.310.
- **Positive and negative work; neutral is weak.** Three-star reviews are often mixed ("loved the characters, hated the ending"), and star ratings are a noisy label for them. Neutral is also only 4–6% of the data.
- **Logistic Regression beats Naive Bayes mainly on neutral** (F1 0.308 vs 0.240). Naive Bayes finds more negatives (recall 0.68) but with more false alarms.
- **Merging editions barely moved the score.** An earlier run, before editions were fully merged, scored 0.890 accuracy and 0.629 macro F1, so cross-edition leakage was not inflating results much.

## Ideas not yet tried

- Aspect-level sentiment (plot, pacing, characters…) would capture mixed reviews better than one label per review.
- Calibrating confidence scores, so "low confidence" can be used to flag reviews for human review.
- A small transformer model; likely better on neutral, at a higher serving cost.
