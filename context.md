# HydroTwin AI: Complete Project Context for Claude

This document provides a comprehensive technical overview of the HydroTwin AI project. It is structured to give an AI assistant full context on the codebase, architecture, domain logic, data models, physics equations, machine learning pipelines, and operational workflows.

---

## 1. Project Overview & Vision

**HydroTwin AI** is an end-to-end cyber-physical digital twin and operational decision-support system for municipal Water Distribution Networks (WDNs). It couples physical hydraulic modeling with machine learning, empirical urban demand forecasting, generative AI operational advisory, automated field alerting, and persistent event auditing.

### Primary Capabilities
- **Physics-Based Hydraulic Twin**: Simulates the benchmark EPA Net1 network in real time using EPANET 2.2 and WNTR under pressure-dependent demand (PDD) regimes.
- **Machine Learning Leak Detection & Localization**: A Scikit-learn Random Forest classifier processes 18-dimensional spatial pressure deficit vectors to isolate and localize pipe breaches to specific junction nodes with 93.1% multi-class accuracy.
- **Climatological Urban Demand Forecasting**: A HistGradientBoosting regression pipeline trained on empirical Chennai municipal District Metered Area (DMA) consumption data, predicting 24-hour diurnal demand curves with 98.41% R2 accuracy.
- **Cyber-Physical Disambiguation**: Differentiates between physical pipe fractures (localized pressure deficit) and climate-induced consumption surges (widespread uniform head drops during heatwaves).
- **Generative AI Operator Copilot**: Real-time SCADA telemetry is injected into Google Gemini 2.5 Flash to generate valve-isolation protocols and field response advisories (with deterministic offline fallback).
- **Autonomous Field Alerting**: Dispatches instant webhook alerts via Telegram (@HydroTwinBot) when breach probability exceeds 50%.
- **Chronological Event Audit Trail**: An SQLite-backed logging system that records timestamped leak detections, baseline resets, and telemetry anomalies with search, filtering, and JSON export.

---

## 2. High-Level System Architecture

```
+-------------------------------------------------------------------------------+
|                             Frontend (React 19 + TypeScript)                 |
|  - Interactive SVG Network Map             - 24-Hour Comparative Pressure     |
|  - Demand Forecast Visualizer with Bounds  - GenAI Copilot Advisory Chat      |
|  - Engineering Formulations Reference      - Slide-Over Event Audit Drawer    |
+---------------------------------------+---------------------------------------+
                                        | REST API (JSON via fetch)
+---------------------------------------v---------------------------------------+
|                             Backend API Gateway (FastAPI)                     |
|                                     backend/app.py                            |
+-------------------+-------------------+-------------------+-------------------+
                    |                   |                   |
                    v                   v                   v
+-----------------------+ +-----------------------+ +-----------------------+
|  Hydraulic Simulation | |    Machine Learning   | |    Generative AI      |
|     (WNTR / EPANET)   | |      (Scikit-learn)   | |    (Google Gemini)    |
| - Net1 Topology       | | - Random Forest       | | - Gemini 2.5 Flash    |
| - Hazen-Williams Loss | |   Leak Localization   | | - Deterministic Rules |
| - Todini GGA Solver   | | - HistGradientBoost   | | - SQLite Persistence  |
| - Torricelli Orifice  | |   Demand Forecasting  | | - Telegram Dispatch   |
+-----------------------+ +-----------------------+ +-----------------------+
```

---

## 3. Repository Directory Structure

```
water-digital-twin/
├── README.md                           # Public GitHub documentation (no emojis)
├── context.md                          # Comprehensive AI context reference (this file)
│
├── backend/
│   ├── app.py                          # FastAPI application and route controllers
│   ├── ai.py                           # Facade module exporting leak detection routines
│   ├── simulation.py                   # WNTR/EPANET cyber-physical simulation engine
│   ├── requirements.txt                # Python backend dependencies
│   │
│   ├── data/
│   │   ├── Net1.inp                    # EPANET network benchmark definition
│   │   ├── chennai_demand_cleaned.csv  # Cleaned hourly Chennai demand time-series
│   │   ├── chennai_demand_raw.csv      # Raw Chennai DMA benchmark dataset
│   │   ├── leak_dataset.csv            # Synthetic hydraulic training dataset (2,400+ runs)
│   │   ├── leak_model.joblib           # Trained Random Forest classifier binary
│   │   ├── demand_forecast_model.joblib# Trained HistGradientBoosting regressor binary
│   │   ├── digital_twin_incidents.db   # SQLite database (event_logs and incidents)
│   │   └── bwdf_demand_cleaned.csv     # Legacy Battle of Water Demand Forecasting data
│   │
│   ├── leak_detection/                 # Spatial leak classification package
│   │   ├── __init__.py
│   │   ├── dataset_generator.py        # Generates synthetic orifice burst scenarios
│   │   ├── train_model.py              # Trains and serializes Random Forest model
│   │   ├── inference.py                # predict_leak() runtime feature extraction
│   │   └── evaluate_model.py           # Confusion matrix, classification report, ROC
│   │
│   ├── demand_forecast/                # Climatological demand forecasting package
│   │   ├── __init__.py
│   │   ├── data_loader.py              # Loads and cleans municipal DMA datasets
│   │   ├── feature_engineering.py      # Cyclical hour, lag, and weather transforms
│   │   ├── train_forecast.py           # Trains HistGradientBoostingRegressor
│   │   ├── inference.py                # Generates 24-hour forward predictions
│   │   └── evaluate_forecast.py        # Computes R2, MAE, RMSE, MAPE metrics
│   │
│   ├── genai/                          # Decision support and incident logging
│   │   ├── __init__.py
│   │   ├── advisor.py                  # Google Gemini client with offline fallback
│   │   └── incident_logger.py          # SQLite database CRUD operations
│   │
│   ├── notifications/                  # Automated alerting
│   │   ├── __init__.py
│   │   └── telegram.py                 # Telegram Bot API webhook dispatcher
│   │
│   └── notebooks/                      # Data science research notebooks
│       ├── 01_leak_detection_and_localization.ipynb
│       └── 02_water_demand_forecasting.ipynb
│
├── frontend/
│   ├── index.html                      # Single page HTML entry point
│   ├── package.json                    # Node dependencies and scripts
│   ├── vite.config.ts                  # Vite 8 build configuration
│   ├── tsconfig.json                   # TypeScript compiler options
│   │
│   ├── public/
│   │   ├── favicon.svg                 # Application favicon
│   │   └── icons.svg
│   │
│   └── src/
│       ├── main.tsx                    # React application entry point
│       ├── App.tsx                     # Top-level state, navigation, timeline scrubber
│       ├── api.ts                      # Typed REST client calling backend endpoints
│       ├── types.ts                    # TypeScript shared interfaces and data models
│       ├── index.css                   # Tailwind CSS v4 styling rules
│       │
│       ├── views/                      # Main application view screens
│       │   ├── HydraulicTwinView.tsx   # Network SVG map, pressure charts, leak sandbox
│       │   ├── DemandForecastingView.tsx# Chennai demand forecasting and weather controls
│       │   ├── GenAIAssistantView.tsx  # Interactive operator copilot chat interface
│       │   └── EngineeringFormulationsView.tsx # KaTeX mathematical equations reference
│       │
│       └── components/                 # Reusable UI components
│           ├── NetworkMap.tsx          # Interactive SVG topological digital twin
│           ├── PressureChart.tsx       # 24-hour comparative pressure curves (Recharts)
│           ├── DemandForecastChart.tsx # 24-hour forecast with uncertainty ribbons
│           ├── ScenarioControlBar.tsx  # Temperature, weekend, and weather presets
│           ├── LeakControlPanel.tsx    # Orifice area sliders and leak injection
│           ├── AIAlertCard.tsx         # Real-time ML diagnostic summary
│           ├── AIOverviewCard.tsx      # Plain-language layman operational summary
│           └── EventLogDrawer.tsx      # Slide-over audit trail with JSON export
│
└── docs/
    └── screenshots/                    # Documentation screenshots
        ├── twin_overview.png
        ├── demand_forecast.png
        ├── formulations.png
        ├── genai_assistant.png
        └── event_log.png
```

---

## 4. Hydraulic Physics Engine & Net1 Topology

The physics engine is implemented in `backend/simulation.py` using **WNTR 1.2.0** and **EPANET 2.2**.

### EPA Net1 Topology
- **1 Reservoir**: "River" (fixed head at 700 ft / 213.36 m).
- **1 Elevated Storage Tank**: "Tank 2" (elevation 850 ft / 259.08 m, max head 45.72 m).
- **9 Monitored Junctions**: `10`, `11`, `12`, `13`, `21`, `22`, `23`, `31`, `32`.
- **1 Pump**: Link `9` (pumps water from the reservoir into the distribution network).
- **12 Pipes**: Links `1` through `8`, and `10` through `12`.
- **Base Consumption**: 69.399 L/s (1,100 GPM).

### Governing Equations

#### 1. Hazen-Williams Head Loss Equation
Calculates frictional energy dissipation along conduit links:
```
h_f = 10.67 * (L / (C^1.852 * D^4.8704)) * Q^1.852
```
- `h_f`: Head loss (m)
- `L`: Pipe length (m)
- `C`: Hazen-Williams roughness coefficient (100 to 140 for ductile/cast iron)
- `D`: Internal pipe diameter (m)
- `Q`: Volumetric flow rate (m3/s)

#### 2. Nodal Mass Continuity (Kirchhoff's First Law)
Enforces mass conservation at each junction node:
```
sum(Q_in) - sum(Q_out) = q_base * M(t) + q_leak(t)
```
- `sum(Q_in)`: Total inflow to node (L/s)
- `sum(Q_out)`: Total outflow from node (L/s)
- `q_base`: Base consumer demand (L/s)
- `M(t)`: Diurnal demand multiplier at hour t (derived dynamically from the ML demand model)
- `q_leak(t)`: Active leak discharge (L/s)
- Solved via Todini's Global Gradient Algorithm (GGA) to relative error < 1e-5.

#### 3. Torricelli Pressure-Dependent Orifice Leak Flow
Calculates water loss through simulated physical pipe ruptures:
```
Q_leak = C_d * A_orifice * sqrt(2 * g * max(0, H_j - E_j))
```
- `C_d`: Discharge coefficient (0.75)
- `A_orifice`: Fracture cross-sectional area (0.001 to 0.015 m2 / 10 to 150 cm2)
- `g`: Gravitational acceleration (9.81 m/s2)
- `H_j - E_j`: Available pressure head above ground elevation at junction j (m)

---

## 5. Machine Learning Models & Metrics

### Model 1: Leak Detection & Localization (Random Forest)
- **File**: `backend/leak_detection/train_model.py` and `inference.py`
- **Model Type**: `sklearn.ensemble.RandomForestClassifier` (100 estimators, max_depth=None)
- **Input Feature Vector**: 18-element spatial vector in R^18:
  ```
  x = [ P_10, ..., P_32, Delta_P_10, ..., Delta_P_32 ]
  Delta_P_i = P_baseline,i(t) - P_observed,i(t)
  ```
- **Classes (10 classes)**: `Normal`, `10`, `11`, `12`, `13`, `21`, `22`, `23`, `31`, `32`
- **Training Data**: 3,993 synthetic scenarios across varying breach areas (10 to 150 cm2), nodes, and hours.
- **Evaluation Set**: 999 out-of-sample physical simulations.
- **Performance Metrics**:
  - Exact Node Localization Accuracy: **93.09%**
  - Binary Leak vs. Normal Detection: **> 98.0%**
  - Spatial ROC-AUC: **98.1%**
- **Confidence Computation**:
  ```
  Confidence(class) = (Trees voting for class) / (Total trees = 100)
  Leak Probability = 1.0 - P(Normal)
  ```
- **Severity Mapping**:
  - `CRITICAL`: Leak probability >= 0.85 or max pressure drop > 25.0 m
  - `HIGH`: Leak probability >= 0.65 or max pressure drop > 12.0 m
  - `MEDIUM`: Leak probability >= 0.40
  - `NORMAL`: No leak or probability < 0.30

### Model 2: Climatological Demand Forecasting (HistGradientBoosting)
- **File**: `backend/demand_forecast/train_forecast.py` and `inference.py`
- **Model Type**: `sklearn.ensemble.HistGradientBoostingRegressor`
- **Dataset**: Chennai Municipal Water Demand Dataset (hourly consumption across 10 DMAs, ambient temperature, humidity, rainfall, windspeed).
- **Training Samples**: 15,608 hourly records (80% split).
- **Test Samples**: 3,903 out-of-sample hourly records (20% split).
- **Feature Pipeline**:
  - Hour of day (0 to 23)
  - Day of week (0 to 6)
  - Weekend binary flag (0 = Weekday, 1 = Weekend)
  - Harmonic cyclical encodings: `sin(2*pi*hour/24)`, `cos(2*pi*hour/24)`
  - Ambient temperature (C), humidity (%), rainfall (mm), windspeed (km/h)
  - Autoregressive demand lags: `t - 1h`, `t - 24h`, `t - 168h`
  - 24-hour rolling mean and standard deviation
- **Performance Metrics**:
  - Coefficient of Determination (R2): **98.41%**
  - Mean Absolute Percentage Error (MAPE): **1.04%**
  - Mean Absolute Error (MAE): **3.16 L/s**
  - Root Mean Squared Error (RMSE): **4.16 L/s**
  - 95% Confidence Interval: **+/- 8.16 L/s** (+/- 1.96 * residual standard deviation of 4.16)

### Model 3: Cyber-Physical Disambiguation Engine
Implemented in `backend/simulation.py` (lines 160-196):
- Distinguishes between two conditions that produce similar surface SCADA pressure drops:
  1. **Physical Pipe Breach** (`ANOMALOUS_LEAK_CONFIRMED`): Characterized by high spatial variance where pressure crater is isolated to a single node, accompanied by network inflow exceeding the ML demand envelope.
  2. **Thermal Heatwave Surge** (`WEATHER_DEMAND_SURGE`): Characterized by low spatial variance where temperature >= 30 C induces high but uniform consumer demand across all 9 nodes.
  3. **Hydraulic Equilibrium** (`NOMINAL`): All pressures and flows reside within the 95% confidence interval.

### Model 4: Generative AI Operator Copilot
- **File**: `backend/genai/advisor.py`
- **LLM**: Google Gemini 2.5 Flash (`google-genai` SDK)
- **Input Context**: Injects current simulation hour, temperature, weekend flag, active leak node, pressure drop magnitude, Tank 2 storage level, disambiguation state, and operator query.
- **Output Schema**: Structured advisory with root-cause analysis, step-by-step valve throttling instructions, and field response protocols.
- **Deterministic Offline Fallback**: If `GEMINI_API_KEY` is unset or network is unreachable, an internal expert system evaluates hydraulic rules and outputs identical structured advice with zero downtime.

---

## 6. SQLite Database & Persistence

- **Database Path**: `backend/data/digital_twin_incidents.db`
- **Module**: `backend/genai/incident_logger.py`

### Schema: `event_logs` Table
Tracks real-time telemetry events, breach injections, and network resets:
```sql
CREATE TABLE IF NOT EXISTS event_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp TEXT NOT NULL,
    event_type TEXT NOT NULL,
    severity TEXT NOT NULL,
    node_id TEXT,
    leak_area REAL,
    pressure_drop REAL,
    confidence REAL,
    details TEXT NOT NULL,
    simulation_hour INTEGER
);
```

### Schema: `incidents` Table
Tracks AI advisory consultations and emergency responses:
```sql
CREATE TABLE IF NOT EXISTS incidents (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp TEXT NOT NULL,
    incident_type TEXT NOT NULL,
    severity TEXT NOT NULL,
    node_id TEXT,
    leak_area REAL,
    pressure_drop REAL,
    confidence REAL,
    root_cause TEXT,
    recommended_actions TEXT,
    llm_response TEXT,
    operator_notes TEXT
);
```

---

## 7. REST API Endpoints Reference

All endpoints are hosted on `http://localhost:8000` via FastAPI (`backend/app.py`).

| Method | Endpoint | Query / Body Parameters | Response Payload |
|---|---|---|---|
| `GET` | `/` | None | API status, version, model metadata |
| `GET` | `/network` | None | `{ nodes: [...], links: [...] }` with coordinates |
| `GET` | `/simulate` | `temp` (float), `is_weekend` (int) | Full 24h baseline simulation results, risk assessment, disambiguation |
| `POST` | `/inject-leak` | `{ node_id, leak_area, temperature, is_weekend }` | Leak simulation results, auto-logged event, Telegram alert dispatch |
| `POST` | `/detect-leak` | `{ current_pressures, baseline_pressures }` | ML prediction: `is_leak`, `localized_node`, `confidence`, `severity` |
| `GET` | `/forecast-demand`| `base_temperature`, `is_weekend` | 24h forecast array, peak hour, volumetric total, uncertainty bounds |
| `POST` | `/ask-ai` | `{ prompt, current_pressures, leak_node_id, ... }` | Gemini advisory text, structured isolation steps, incident ID |
| `POST` | `/send-telegram-alert` | `{ leak_node_id, leak_area, pressure_drop, ... }` | Webhook status, message ID |
| `GET` | `/events` | `limit` (int, default=50) | Chronological telemetry audit records from SQLite |
| `POST` | `/events` | `{ event_type, severity, node_id, details, ... }` | Newly created event record |
| `GET` | `/ai-incidents` | `limit` (int, default=20) | Historical GenAI incident triage records |

---

## 8. Frontend Architecture & State Management

Built with **React 19**, **TypeScript**, **Vite 8**, and **Tailwind CSS v4**.

### Global State (`frontend/src/App.tsx`)
- `topology`: Network nodes and links loaded on mount.
- `baselineResults` / `currentResults`: 24-hour pressure and flow matrices.
- `currentTimestep`: Active hour (0 to 24) controlled by the timeline scrubber.
- `selectedNode`: Currently highlighted junction or tank.
- `leakNodeId`: Target junction for simulated pipe breach (null if nominal).
- `temperature` (default 22.0 C) / `isWeekend` (default 0): Active scenario parameters.
- `events`: Array of `NetworkEventLog` records synced from the backend.
- `isEventDrawerOpen`: Boolean controlling the slide-over audit drawer.
- `currentView`: Active navigation tab (`twin`, `forecast`, `genai`, `formulations`).

### Top-Level Views (`frontend/src/views/`)
1. **`HydraulicTwinView.tsx`**:
   - Renders `NetworkMap.tsx`: Interactive SVG rendering of pipes, pumps, tanks, and junctions with dynamic pressure-color mapping (green = nominal, red = breach).
   - Renders `PressureChart.tsx`: 24-hour comparative pressure curves (nominal baseline vs. live breach).
   - Renders `LeakControlPanel.tsx`: Sliders for breach area (10 to 150 cm2) and injection triggers.
   - Renders `AIAlertCard.tsx`: Real-time Scikit-learn detection probability and sensor attribution.
   - Renders `AIOverviewCard.tsx`: Side-docked layman summary translating technical SCADA values into simple status items.
2. **`DemandForecastingView.tsx`**:
   - Renders `DemandForecastChart.tsx`: 24-hour municipal demand forecast with shaded 95% confidence ribbons (+/- 8.16 L/s).
   - Displays peak consumption hour, total daily delivery volume, and model goodness-of-fit ($R^2 = 98.41\%$).
   - Renders `ScenarioControlBar.tsx`: Weather controls with presets (Nominal 22 C, Heatwave 38 C, Monsoon 26 C, Weekend Surge).
3. **`GenAIAssistantView.tsx`**:
   - Chat interface connecting to Google Gemini 2.5 Flash.
   - Quick prompt pills for emergency valve isolation, tank drawdown analysis, and crew dispatch.
   - Formatted Markdown checklists for field operators.
4. **`EngineeringFormulationsView.tsx`**:
   - KaTeX-rendered scientific formulations page detailing all 8 governing physical and statistical equations.
   - Filterable by domain: Hydraulics, Machine Learning, Forecasting, and Disambiguation.

### Slide-Over Component (`frontend/src/components/EventLogDrawer.tsx`)
- Slide-over panel accessible from the top navigation bar.
- Displays real-time badge count of network events.
- Features severity filters (`ALL`, `CRITICAL`, `ELEVATED`, `NORMAL`) and text search.
- One-click **Export JSON** button downloading complete audit logs.
- Normalizes confidence percentage values for clean display.

---

## 9. Running and Operating the System

### Prerequisites
- Python 3.9+ with virtualenv
- Node.js 18+ and npm

### Starting the Backend
```bash
cd backend
source .venv/bin/activate
uvicorn app:app --host 0.0.0.0 --port 8000 --reload
```
- API Base: `http://localhost:8000`
- Interactive OpenAPI / Swagger Docs: `http://localhost:8000/docs`

### Starting the Frontend
```bash
cd frontend
npm run dev
```
- Web Application: `http://localhost:5173`

### Building for Production
```bash
cd frontend
npm run build
```
- Output generated in `frontend/dist/` with zero TypeScript errors.

---

## 10. Development Conventions & Rules

- **Git Commit Messages**: Must be human-like, descriptive, and strictly without emojis (e.g., `Add timestamped event log drawer for leak detections and hydraulic actions`).
- **Git Push Policy**: Changes are committed and pushed directly to `origin/main` after each verified feature or bugfix.
- **Documentation**: All public documentation files (including `README.md` and `context.md`) must avoid emojis.
- **Design Philosophy**: Industrial dark theme (`#000000` canvas, `#09090b` panels, `zinc-800` borders) prioritizing high contrast, fast telemetry updates, and clear cyber-physical indicators.
