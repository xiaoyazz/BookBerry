import logging
import os
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Annotated, Literal

from fastapi import FastAPI
from pydantic import BaseModel, Field, StringConstraints

from app.model import load_model

logging.basicConfig(level=os.getenv("LOG_LEVEL", "INFO").upper(), format="%(levelname)s %(name)s: %(message)s")
logger = logging.getLogger("ml-service")

DEFAULT_MODELS_DIR = Path(__file__).resolve().parents[1] / "models"


@asynccontextmanager
async def lifespan(app: FastAPI):
    models_dir = Path(os.getenv("MODELS_DIR", DEFAULT_MODELS_DIR))
    app.state.version, app.state.model = load_model(models_dir, os.getenv("MODEL_VERSION"))
    logger.info("Loaded sentiment model %s", app.state.version)
    yield


app = FastAPI(title="BookBerry ML service", lifespan=lifespan)

ReviewText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=20_000)]


class PredictRequest(BaseModel):
    texts: list[ReviewText] = Field(min_length=1, max_length=500)


class Prediction(BaseModel):
    label: Literal["negative", "neutral", "positive"]
    confidence: float


class PredictResponse(BaseModel):
    modelVersion: str
    predictions: list[Prediction]


@app.get("/health")
def health() -> dict:
    return {"status": "ok", "modelVersion": app.state.version}


@app.post("/predict")
def predict(request: PredictRequest) -> PredictResponse:
    model = app.state.model
    probabilities = model.predict_proba(request.texts)
    classes = model.classes_
    predictions = [
        Prediction(label=classes[row.argmax()], confidence=round(float(row.max()), 4)) for row in probabilities
    ]
    return PredictResponse(modelVersion=app.state.version, predictions=predictions)
