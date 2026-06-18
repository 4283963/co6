import os
import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional
from sklearn.decomposition import PCA
from sklearn.manifold import TSNE

app = FastAPI(title="Paper Vector Visualization API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

DATA_PATH = os.path.join(os.path.dirname(__file__), "data", "papers_vectors.csv")

VECTOR_DIM = 128


class PaperPoint(BaseModel):
    paper_id: str
    title: str
    category: str
    x: float
    y: float


class ReductionResponse(BaseModel):
    method: str
    points: List[PaperPoint]
    categories: List[str]


def load_data() -> pd.DataFrame:
    if not os.path.exists(DATA_PATH):
        raise HTTPException(status_code=500, detail="Data file not found. Please run generate_data.py first.")
    df = pd.read_csv(DATA_PATH, encoding="utf-8-sig")
    return df


def extract_vectors(df: pd.DataFrame) -> np.ndarray:
    feature_cols = [f"feat_{i:03d}" for i in range(VECTOR_DIM)]
    return df[feature_cols].values


@app.get("/")
def root():
    return {"message": "Paper Vector Visualization API", "endpoints": ["/reduce", "/categories"]}


@app.get("/categories")
def get_categories():
    df = load_data()
    return {"categories": sorted(df["category"].unique().tolist())}


@app.get("/reduce", response_model=ReductionResponse)
def reduce_dimensions(
    method: str = Query("pca", description="Dimensionality reduction method: 'pca' or 'tsne'"),
    perplexity: Optional[int] = Query(30, description="Perplexity for t-SNE (only used when method=tsne)")
):
    method = method.lower()
    if method not in ("pca", "tsne"):
        raise HTTPException(status_code=400, detail="Method must be 'pca' or 'tsne'")

    df = load_data()
    vectors = extract_vectors(df)

    try:
        if method == "pca":
            reducer = PCA(n_components=2, random_state=42)
            coords = reducer.fit_transform(vectors)
        else:
            effective_perplexity = min(perplexity, len(df) - 1)
            reducer = TSNE(n_components=2, perplexity=effective_perplexity, random_state=42)
            coords = reducer.fit_transform(vectors)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Reduction failed: {str(e)}")

    points = []
    for idx, row in df.iterrows():
        points.append(PaperPoint(
            paper_id=row["paper_id"],
            title=row["title"],
            category=row["category"],
            x=float(coords[idx, 0]),
            y=float(coords[idx, 1])
        ))

    categories = sorted(df["category"].unique().tolist())

    return ReductionResponse(method=method, points=points, categories=categories)


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
