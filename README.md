# HydroTwin AI: Cyber-Physical Water Distribution Network Digital Twin

HydroTwin AI is an end-to-end cyber-physical digital twin and decision-support system for municipal water distribution networks (WDNs). It couples physical hydraulic modeling via EPANET and WNTR with machine learning for real-time anomaly detection, weather-correlated urban demand forecasting on empirical benchmark data, generative AI operational advisory, automated incident alerting, and persistent chronological event auditing.

## Launch Video

[![HydroTwin AI launch video: a simulated pipe burst localized at Junction J12](docs/video/hydrotwin-launch.jpg)](docs/video/hydrotwin-launch.mp4)

A 22-second tour of the running app. A pipe burst is simulated at Junction J12, the Random Forest localizes it, the field crew receives the Telegram alert, and the demand forecast responds to temperature. Click the image to open the video.

---

## Architectural Overview

The system bridges physics-based hydraulic simulation and data-driven intelligence through six interconnected components:

1. **Hydraulic Simulation Engine**: Pressure-driven and demand-driven simulation of the EPANET Net1 topology using WNTR (Water Network Tool for Resilience). Computes nodal pressures, pipe flow velocities, and tank storage dynamics over 24-hour cycles.
2. **Machine Learning Anomaly Detection**: A Scikit-Learn Random Forest ensemble classifier trained on multi-sensor spatial pressure deficit vectors to isolate and localize pipe breaches with high accuracy.
3. **Climatological Demand Forecasting**: A HistGradientBoosting regression pipeline trained on continuous hours of Chennai municipal District Metered Area (DMA) consumption records, mapping ambient temperature and calendar patterns to diurnal withdrawal curves.
4. **Autonomous Notification Engine**: Background dispatch service integrating with the Telegram Bot API to deliver incident notifications when leak probability exceeds 50%, with debouncing to suppress duplicate alerts.
5. **Generative AI Advisory & Formulations Reference**: Context-injected LLM triage assistant powered by Google Gemini (with offline deterministic fallback) and a dedicated KaTeX-rendered mathematical reference detailing governing physical and statistical equations.
6. **Chronological Event Audit & Persistence Engine**: SQLite-backed operational event logging that automatically captures timestamped leak detections, baseline resets, pressure deficit signatures, and operator actions with full JSON export capabilities.

---

## System Screenshots

### 1. Hydraulic Twin and Leak Detection
Real-time topology visualizer showing live nodal heads, flow vectors, leak injection sandbox, and dual-model AI diagnostics.

![Hydraulic Twin and Leak Detection](docs/screenshots/twin_overview.png)

### 2. Urban Demand Forecasting (Chennai DMA Benchmark)
24-hour predictive municipal demand curves with 95% confidence intervals, weather scenario controls, and forward hydraulic stress predictions.

![Urban Demand Forecasting](docs/screenshots/demand_forecast.png)

### 3. Engineering and Mathematical Formulations
Transparent physics and mathematical formulations rendered with KaTeX, covering Hazen-Williams head loss, Torricelli orifice discharge, mass continuity, Random Forest spatial feature vectors, and R2 regression metrics.

![Mathematical Formulations](docs/screenshots/formulations.png)

### 4. GenAI Operator Decision Support
Incident response advisory interface injecting real-time WNTR simulation context, anomaly vectors, and the leak vs demand surge assessment into Google Gemini for operational guidance.

![GenAI Operator Assistant](docs/screenshots/genai_assistant.png)

### 5. Timestamped Event Audit Log
Slide-over audit trail capturing chronological telemetry events, localized breach notifications, model confidence metrics, and one-click JSON export.

![Timestamped Event Audit Log](docs/screenshots/event_log.png)

---

## Core Features

- **Interactive Network Visualizer**: SVG-based network topology mapping nodes, reservoirs, tanks, and pipe links with dynamic pressure-color coding.
- **Controlled Leak Sandbox**: Parameterized orifice burst simulation (area 0.001 to 0.015 m2) at target junctions with baseline comparison.
- **Dual-Model Disambiguation**: Differentiates between localized physical pipe breaches and widespread thermal demand surges caused by heatwaves.
- **24-Hour Forward Risk Assessment**: Evaluates lowest predicted junction head, Tank 2 drawdown risks, and total volume delivery under varying temperatures (10 C to 42 C).
- **Plain-Language AI Summaries**: Side-docked overview card translating complex hydraulic engineering parameters into concise status points (Water Pressure, Pipe Status, Action Required).
- **Timestamped Event Audit Drawer**: Slide-over panel tracking chronological leak detections, severity levels (Critical, Elevated, Nominal), localized junction badges, and one-click JSON export for regulatory compliance.
- **Autonomous Telegram Alerting**: Immediate webhook dispatch to field crews via Telegram (@HydroTwinBot) with anti-spam deduplication. Alerts that Telegram rejects as invalid Markdown are resent as plain text.
- **Academic Mathematical Reference**: Dedicated formulations page rendering governing fluid dynamics and machine learning equations with KaTeX.

---

## Governing Formulations

### Hazen-Williams Head Loss Equation
Governs frictional energy dissipation along conduit links:

```
h_f = 10.67 * (L / (C^1.852 * D^4.8704)) * Q^1.852
```

Where:
- h_f = Head loss (m)
- L = Pipe length (m)
- C = Roughness coefficient (dimensionless)
- D = Pipe diameter (m)
- Q = Flow rate (m3/s)

### Nodal Mass Continuity (Kirchhoff's First Law)
Enforces conservation of fluid mass at network junctions:

```
sum(Q_in) - sum(Q_out) = q_base * M(t) + q_leak(t)
```

Where:
- sum(Q_in) = Total volumetric inflow rate entering junction (L/s)
- sum(Q_out) = Total volumetric outflow rate exiting junction (L/s)
- q_base = Nominal base consumer demand (L/s)
- M(t) = Diurnal time pattern multiplier factor
- q_leak(t) = Pressure-dependent orifice rupture loss (L/s)

### Torricelli Orifice Leak Equation
Calculates pressure-dependent discharge through physical pipe ruptures:

```
Q_leak = C_d * A_orifice * sqrt(2 * g * max(0, H_j - E_j))
```

Where:
- C_d = Discharge coefficient (0.75)
- A_orifice = Fracture area (m2)
- g = 9.81 m/s2
- H_j - E_j = Available pressure head at damaged junction (m)

### Spatial Feature Vector for ML Localization
Constructs an 18-element normalized residual vector across 9 monitored junctions:

```
x = [ P_10, ..., P_32, Delta_P_10, ..., Delta_P_32 ] in R^18
Delta_P_i = P_baseline,i(t) - P_actual,i(t)
```

### Demand Forecasting Formulation
Gradient-boosted regression modeling urban demand with harmonic cyclical transforms:

```
D_hat(t, T, w) = sum( f_m( Hour_t, T, w, sin(2*pi*t/24), cos(2*pi*t/24) ) )
```

Where:
- D_hat(t) = Predicted municipal demand withdrawal rate (L/s)
- T = Ambient temperature (C)
- w = Weekend binary indicator flag (0 = Weekday, 1 = Weekend)
- sin/cos = Continuous cyclical harmonic encodings

---

## Technology Stack

### Backend
- **Framework**: FastAPI (Python 3.9+)
- **Hydraulic Engine**: WNTR (Water Network Tool for Resilience), EPANET 2.2
- **Machine Learning**: Scikit-Learn (RandomForestClassifier, HistGradientBoostingRegressor, Joblib)
- **Data Processing**: NumPy, Pandas
- **Database & Persistence**: SQLite (digital_twin_incidents.db for event and advisory logs)
- **GenAI Integration**: Google GenAI SDK (Gemini 2.5 Flash / Flash Lite)
- **Notifications**: Telegram Bot API via Requests

### Frontend
- **Framework**: React 19, TypeScript
- **Build Tool**: Vite 8
- **Styling**: Tailwind CSS v4
- **Charts and Visualization**: Recharts, Custom SVG Network Renderer
- **Math Rendering**: KaTeX
- **Icons**: Lucide React
- **Markdown**: React-Markdown

---

## API Endpoints Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/` | API status, healthcheck, and model metadata |
| `GET` | `/network` | Network topology nodes, links, and coordinates |
| `GET` | `/simulate` | Runs 24h baseline simulation under specified temperature and day type |
| `POST` | `/inject-leak` | Simulates pipe burst at selected junction and triggers ML diagnosis |
| `POST` | `/detect-leak` | Real-time ML inference given nodal pressure dictionaries |
| `GET` | `/forecast-demand` | 24-hour municipal demand forecast with 95% confidence bounds |
| `POST` | `/ask-ai` | Context-aware operational advisor powered by Gemini |
| `POST` | `/send-telegram-alert` | Dispatches emergency alert to field crew via Telegram bot |
| `GET` | `/events` | Retrieves persistent chronological telemetry and operational audit logs (`limit` 1 to 500, default 50) |
| `POST` | `/events` | Records new operational events into persistent SQLite audit log |
| `GET` | `/ai-incidents` | Historical incident triage logs and advisory history (`limit` 1 to 500, default 20) |

Server errors return a short generic message. The underlying exception is written to the backend log rather than sent to the client.

---

## Running the Tests

The backend has a pytest suite covering the main API endpoints: network topology, baseline simulation, leak injection and detection, the event log, demand forecasting, and Telegram alert text. Telegram calls are stubbed out and each test uses a temporary SQLite database, so no alerts are sent and the real event log is untouched.

```bash
cd backend
pip install -r requirements.txt -r requirements-dev.txt
pytest
```

---

## License

This project is licensed under the MIT License.
