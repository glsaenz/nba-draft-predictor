import os
import ast
import pandas as pd
import numpy as np
from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel
from sklearn.linear_model import LinearRegression
from sklearn.model_selection import train_test_split
from sklearn.metrics import r2_score

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

app = FastAPI(title="NBA Draft Predictor")


def load_and_prepare():
    df = pd.read_csv(os.path.join(BASE_DIR, "NBA_PLAYERS.csv"))
    df.dropna(inplace=True)

    priority = ["Center", "Forward", "Guard"]

    def pick_position(raw):
        pos_list = ast.literal_eval(raw) if isinstance(raw, str) else raw
        for p in priority:
            if p in pos_list:
                return p
        return pos_list[0] if pos_list else None

    df["Position"] = df["Position"].apply(pick_position)
    return df


def build_models(df):
    positions = ["Center", "Guard", "Forward"]
    stats = ["FG%", "TRB", "AST"]
    store = {}

    for pos in positions:
        sub = df[df["Position"] == pos]
        store[pos] = {}
        for stat in stats:
            x = sub[["Height", "Weight"]]
            y = sub[stat]
            x_train, x_test, y_train, y_test = train_test_split(
                x, y, test_size=0.65, random_state=42
            )
            m = LinearRegression().fit(x_train, y_train)
            r2 = float(r2_score(y_test, m.predict(x_test)))
            store[pos][stat] = {
                "model": m,
                "r2": round(r2, 4),
                "intercept": float(m.intercept_),
                "coef_h": float(m.coef_[0]),
                "coef_w": float(m.coef_[1]),
                "scatter": sub[["Height", "Weight", stat]].rename(
                    columns={stat: "z"}
                ).to_dict("records"),
                "h_range": [float(sub["Height"].min()), float(sub["Height"].max())],
                "w_range": [float(sub["Weight"].min()), float(sub["Weight"].max())],
            }
    return store


df_global = load_and_prepare()
models = build_models(df_global)


class PredictRequest(BaseModel):
    position: str
    height: float
    weight: float


@app.get("/")
def root():
    return FileResponse(os.path.join(BASE_DIR, "static", "index.html"))


@app.post("/predict")
def predict(req: PredictRequest):
    pos = req.position.strip().capitalize()
    if pos not in models:
        return {"error": f"Invalid position: {pos}"}

    result = {"position": pos, "height": req.height, "weight": req.weight, "stats": {}}
    new_pt = pd.DataFrame([[req.height, req.weight]], columns=["Height", "Weight"])

    for stat in ["FG%", "TRB", "AST"]:
        info = models[pos][stat]
        pred = float(info["model"].predict(new_pt)[0])
        result["stats"][stat] = {
            "prediction": round(pred, 2),
            "r2": info["r2"],
            "intercept": info["intercept"],
            "coef_h": info["coef_h"],
            "coef_w": info["coef_w"],
            "scatter": info["scatter"],
            "h_range": info["h_range"],
            "w_range": info["w_range"],
        }

    return result


app.mount("/static", StaticFiles(directory=os.path.join(BASE_DIR, "static")), name="static")
