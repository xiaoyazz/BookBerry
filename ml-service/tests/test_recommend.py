import pandas as pd

from training.recommend import recommend

BOOKS = pd.DataFrame(
    [
        {"sourceId": "dragon-1", "title": "Dragon Throne", "description": "A young mage and a dragon war.", "genres": ["Fantasy"], "author": "A. Writer"},
        {"sourceId": "dragon-2", "title": "Dragon Crown: A Novel", "description": "A dragon war and an exiled mage.", "genres": ["Fantasy"], "author": "A. Writer"},
        {"sourceId": "finance", "title": "Money Habits", "description": "Budgeting and saving for retirement.", "genres": ["Business"], "author": "B. Writer"},
        {"sourceId": "career", "title": "Work Smarter", "description": "Habits for a better career.", "genres": ["Business"], "author": "B. Writer"},
    ]
)
REVIEWS = pd.DataFrame(
    [
        {"bookSourceId": "dragon-1", "text": "Amazing world building and magic system."},
        {"bookSourceId": "dragon-2", "text": "The magic system and world building are superb."},
        {"bookSourceId": "finance", "text": "Practical budgeting advice."},
        {"bookSourceId": "career", "text": "Practical career advice, from Dragon Crown fans."},
    ]
)


def test_similar_books_rank_first_and_explain_why():
    result = recommend(BOOKS, REVIEWS, top_k=2)
    first = result[result["bookSourceId"] == "dragon-1"].iloc[0]

    assert first["similarSourceId"] == "dragon-2"
    assert first["sharedGenres"] == ["Fantasy"]
    assert "magic" in first["sharedTerms"]


def test_explanations_skip_title_and_author_words():
    result = recommend(BOOKS, REVIEWS, top_k=3)

    assert not any("dragon" in term for terms in result["sharedTerms"] for term in terms)


def test_never_recommends_a_book_to_itself():
    result = recommend(BOOKS, REVIEWS, top_k=5)

    assert not (result["bookSourceId"] == result["similarSourceId"]).any()
    assert result.groupby("bookSourceId").size().max() <= 3
