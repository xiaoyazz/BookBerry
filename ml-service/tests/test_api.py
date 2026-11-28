def test_health_reports_model_version(client):
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "modelVersion": "sentiment-test"}


def test_predict_returns_one_prediction_per_text(client):
    response = client.post("/predict", json={"texts": ["wonderful, loved it", "awful and boring"]})

    assert response.status_code == 200
    body = response.json()
    assert body["modelVersion"] == "sentiment-test"
    assert [p["label"] for p in body["predictions"]] == ["positive", "negative"]
    assert all(0 < p["confidence"] <= 1 for p in body["predictions"])


def test_predict_rejects_invalid_input(client):
    assert client.post("/predict", json={"texts": []}).status_code == 422
    assert client.post("/predict", json={"texts": ["   "]}).status_code == 422
    assert client.post("/predict", json={}).status_code == 422
