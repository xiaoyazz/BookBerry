# Sentiment Model

Model version `sentiment-20261128-0525`. All numbers come from [metrics.json](../ml-service/models/sentiment-20261128-0525/metrics.json), written by `ml-service/training/train.py`.

## Data

Amazon Reviews 2023 Books subset: 20,438 reviews of 134 books after cleaning (see [data/README.md](../data/README.md)). Training also removed 767 reviews whose text duplicated another review, such as "Great book!", leaving 19,671.

Labels come from star ratings: 1–2 negative, 3 neutral, 4–5 positive. Ratings are not model inputs.

| Split      | Books | Reviews | Positive | Neutral | Negative |
| ---------- | ----: | ------: | -------: | ------: | -------: |
| Train      |    93 |  13,498 |   11,494 |     797 |    1,207 |
| Validation |    20 |   3,109 |    2,553 |     213 |      343 |
| Test       |    21 |   3,064 |    2,665 |     149 |      250 |

Splits are grouped by book: no book appears in more than one split.

## Model selection (validation, macro F1)

| Model                   | Setting     |  Macro F1 |
| ----------------------- | ----------- | --------: |
| Logistic Regression     | C = 0.5     |     0.650 |
| Logistic Regression     | C = 2.0     |     0.642 |
| **Logistic Regression** | **C = 8.0** | **0.656** |
| Complement Naive Bayes  | alpha = 0.1 |     0.610 |
| Complement Naive Bayes  | alpha = 0.5 |     0.368 |
| Complement Naive Bayes  | alpha = 1.0 |     0.327 |

Both use TF-IDF on words and word pairs. The best of each model was refit on train + validation and scored once on the test set.

## Test results

| Model                                |  Accuracy |  Macro F1 |
| ------------------------------------ | --------: | --------: |
| **Logistic Regression (deployed)**   | **0.890** | **0.629** |
| Complement Naive Bayes               |     0.885 |     0.600 |
| Always predict "positive" (baseline) |     0.870 |     0.310 |

Per class, Logistic Regression:

| Class    | Precision | Recall |    F1 | Support |
| -------- | --------: | -----: | ----: | ------: |
| Negative |     0.622 |  0.644 | 0.633 |     250 |
| Neutral  |     0.299 |  0.315 | 0.307 |     149 |
| Positive |     0.951 |  0.945 | 0.948 |   2,665 |

Confusion matrix (rows are true labels, columns are predictions):

|              | Negative | Neutral | Positive |
| ------------ | -------: | ------: | -------: |
| **Negative** |      161 |      28 |       61 |
| **Neutral**  |       33 |      47 |       69 |
| **Positive** |       65 |      82 |    2,518 |

## What the numbers say

- **Accuracy is misleading here.** 87% of test reviews are positive, so always guessing "positive" already scores 0.870. Macro F1 weighs the three classes equally and is the metric used for selection: 0.629 against the baseline's 0.310.
- **Positive and negative work; neutral is weak.** Three-star reviews are often mixed ("loved the characters, hated the ending"), and star ratings are a noisy label for them. Neutral is also only 4–6% of the data.
- **Logistic Regression beats Naive Bayes mainly on neutral** (F1 0.307 vs 0.242). Naive Bayes finds more negatives (recall 0.72) but with many more false alarms.

## Ideas not yet tried

- Aspect-level opinions from an LLM (Phase 5) may capture mixed reviews better than one label per review.
- Calibrating confidence scores, so "low confidence" can be used to flag reviews for human review.
- A small transformer model; likely better on neutral, at a higher serving cost.
