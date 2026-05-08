# NBA Draft Predictor

An interactive web app that predicts a prospect's NBA career statistics (FG%, Rebounds, Assists) from their position, height, and weight using linear regression trained on historical player data.

**Stack:** FastAPI · scikit-learn · Plotly.js · Vanilla HTML/CSS

---

## Run Locally

```bash
cd nba-draft-predictor
pip install -r requirements.txt
uvicorn main:app --reload
```

Open http://localhost:8000

---

## Deploy to Render (free)

1. Push this folder to a GitHub repo
2. Go to https://render.com → **New → Web Service**
3. Connect your GitHub repo
4. Set these values:

| Field | Value |
|---|---|
| **Root Directory** | `nba-draft-predictor` |
| **Runtime** | Python 3 |
| **Build Command** | `pip install -r requirements.txt` |
| **Start Command** | `uvicorn main:app --host 0.0.0.0 --port $PORT` |

5. Click **Create Web Service** — Render builds and deploys automatically.

Your app will be live at `https://your-service-name.onrender.com`.

---

## Project Structure

```
nba-draft-predictor/
├── main.py            # FastAPI app — loads data, trains models, serves API
├── NBA_PLAYERS.csv    # Historical NBA player data
├── requirements.txt
└── static/
    ├── index.html     # UI layout
    ├── style.css      # Dark NBA-themed design
    └── app.js         # Fetch API calls + Plotly 3D charts
```

## API

`POST /predict`

```json
{
  "position": "Guard",
  "height": 74,
  "weight": 185
}
```

Returns predicted FG%, rebounds, assists, R² scores, and scatter data for 3D charts.
