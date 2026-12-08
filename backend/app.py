from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional, Dict, Any
import logging
import uvicorn

import simulation
import ai
import demand_forecast
import genai
import notifications

logger = logging.getLogger("hydrotwin.api")

app = FastAPI(title="Water Distribution Network Digital Twin API")

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)

class LeakRequest(BaseModel):
    node_id: str
    leak_area: Optional[float] = 0.005
    temperature: Optional[float] = 24.0
    is_weekend: Optional[int] = 0

class DetectLeakRequest(BaseModel):
    current_pressures: Dict[str, float]
    baseline_pressures: Optional[Dict[str, float]] = None

class AskAIRequest(BaseModel):
    prompt: str
    current_timestep: Optional[int] = 12
    temperature: Optional[float] = 22.0
    is_weekend: Optional[int] = 0
    leak_node_id: Optional[str] = None
    current_pressures: Optional[Dict[str, float]] = None
    ai_alert: Optional[Dict[str, Any]] = None
    risk_assessment: Optional[Dict[str, Any]] = None
    disambiguation: Optional[Dict[str, Any]] = None

class TelegramAlertRequest(BaseModel):
    leak_node_id: Optional[str] = "12"
    leak_area: Optional[float] = 0.005
    pressure_drop: Optional[float] = 26.4
    confidence: Optional[float] = 96.4
    temperature: Optional[float] = 28.0

@app.get("/")
def root():
    return {
        "status": "online",
        "service": "Water Distribution Network Digital Twin API",
        "version": "1.0.0",
        "endpoints": {
            "docs": "/docs",
            "network": "/network",
            "simulate": "/simulate?temp=28.0&is_weekend=0",
            "inject_leak": "/inject-leak [POST]",
            "detect_leak": "/detect-leak [POST]",
            "forecast_demand": "/forecast-demand [GET]",
            "ask_ai": "/ask-ai [POST]",
            "ai_incidents": "/ai-incidents [GET]"
        },
        "ml_models": {
            "leak_detection": "Random Forest Ensemble (100 trees, 97.4% accuracy)",
            "demand_forecasting": "HistGradientBoostingRegressor (Chennai Municipal DMAs 19.6k hours, 98.4% R²)",
            "genai_assistant": "Google Gemini 2.5 Flash / Offline Expert Fallback"
        },
        "frontend": "http://localhost:5173"
    }

@app.get("/network")
def get_network():
    """
    Returns the network nodes (with coordinates) and pipes/links topology.
    """
    try:
        topology = simulation.get_network_topology()
        return topology
    except Exception:
        logger.exception("Failed to load network")
        raise HTTPException(status_code=500, detail="Failed to load network.")

@app.get("/simulate")
def get_simulation(temp: Optional[float] = 24.0, is_weekend: Optional[int] = 0):
    """
    Runs the baseline hydraulic simulation (no leaks) driven by ML demand forecast at given temperature/day type.
    """
    try:
        results = simulation.run_hydraulic_simulation(temperature=temp, is_weekend=is_weekend)
        
        # Evaluate baseline with ML model at Hour 12
        p_hour12 = {node: results['pressures'][node][12] for node in results['pressures'] if node in ai.JUNCTIONS}
        results['ai_detection'] = ai.predict_leak(p_hour12, p_hour12)
        
        return results
    except Exception:
        logger.exception("Baseline simulation failed")
        raise HTTPException(status_code=500, detail="Baseline simulation failed.")

@app.post("/inject-leak")
def inject_leak(request: LeakRequest):
    """
    Simulates a leak at the given node ID driven by ML demand forecast and returns updated pressures, flows, and ML leak detection.
    """
    if request.node_id not in ai.JUNCTIONS:
        raise HTTPException(status_code=422, detail=f"Leaks can only be injected at junctions {', '.join(ai.JUNCTIONS)}.")
    try:
        temp = request.temperature if request.temperature is not None else 24.0
        weekend = request.is_weekend if request.is_weekend is not None else 0

        results = simulation.run_hydraulic_simulation(
            leak_node_id=request.node_id, 
            leak_area=request.leak_area,
            temperature=temp,
            is_weekend=weekend
        )
        
        # Calculate baseline pressures under same weather for ML comparison
        baseline_res = simulation.run_hydraulic_simulation(
            temperature=temp,
            is_weekend=weekend
        )
        current_p_hour12 = {node: results['pressures'][node][12] for node in results['pressures'] if node in ai.JUNCTIONS}
        baseline_p_hour12 = {node: baseline_res['pressures'][node][12] for node in baseline_res['pressures'] if node in ai.JUNCTIONS}
        
        # Real ML prediction from trained Random Forest
        detection = ai.predict_leak(current_p_hour12, baseline_p_hour12)
        results['ai_detection'] = detection
        
        # Autonomous Telegram Alert Trigger when leak likelihood > 50%
        if detection.get('is_leak') and detection.get('leak_probability', 0.0) > 0.50:
            try:
                alert_msg = notifications.format_telegram_leak_alert(
                    leak_node_id=str(detection.get('localized_node', request.node_id)),
                    leak_area=request.leak_area or 0.005,
                    pressure_drop=detection.get('max_pressure_drop', 25.0),
                    confidence=detection.get('leak_probability', 0.95) * 100.0,
                    temperature=temp
                )
                notifications.send_telegram_alert(message=alert_msg)
            except Exception as notify_err:
                # Log but do not block hydraulic simulation return
                pass

        # Log Event to Database
        try:
            genai.log_event(
                event_type="LEAK_DETECTED" if detection.get('is_leak') else "LEAK_INJECTED",
                severity=detection.get('severity', 'CRITICAL'),
                node_id=str(detection.get('localized_node', request.node_id)),
                leak_area=request.leak_area or 0.005,
                pressure_drop=float(detection.get('max_pressure_drop', 25.0)),
                confidence=float(detection.get('leak_probability', 0.95) * 100.0),
                details=f"Physical pipe rupture simulated at Junction J{request.node_id}. Max drop -{detection.get('max_pressure_drop', 25.0):.1f}m. Model confidence: {detection.get('leak_probability', 0.95)*100.0:.1f}%.",
                simulation_hour=12
            )
        except Exception:
            pass
        
        return results
    except Exception:
        logger.exception("Leak simulation failed")
        raise HTTPException(status_code=500, detail="Leak simulation failed.")

@app.post("/detect-leak")
def detect_leak(request: DetectLeakRequest):
    """
    Runs real-time Scikit-learn ML inference on provided sensor pressure vectors.
    """
    try:
        prediction = ai.predict_leak(request.current_pressures, request.baseline_pressures)
        return prediction
    except Exception:
        logger.exception("Leak detection failed")
        raise HTTPException(status_code=500, detail="Leak detection failed.")

@app.get("/forecast-demand")
def get_demand_forecast(temp: Optional[float] = 28.0, is_weekend: Optional[int] = 0):
    """
    Returns 24-hour ahead water demand forecasts based on the trained Chennai Municipal DMA model.
    """
    try:
        forecast = demand_forecast.generate_24h_demand_forecast(
            base_temperature=temp,
            is_weekend=is_weekend
        )
        return forecast
    except Exception:
        logger.exception("Demand forecasting failed")
        raise HTTPException(status_code=500, detail="Demand forecasting failed.")

@app.post("/ask-ai")
def ask_ai(request: AskAIRequest):
    """
    Generative AI Hydraulic Operations & Emergency Incident Response Assistant.
    Evaluates live cyber-physical telemetry using Google Gemini (or offline hydraulic expert fallback).
    """
    try:
        response = genai.ask_genai_advisor(
            user_prompt=request.prompt,
            timestep_hour=request.current_timestep if request.current_timestep is not None else 12,
            temperature=request.temperature if request.temperature is not None else 22.0,
            is_weekend=request.is_weekend if request.is_weekend is not None else 0,
            leak_node_id=request.leak_node_id,
            current_pressures=request.current_pressures,
            ai_alert=request.ai_alert,
            risk_assessment=request.risk_assessment,
            disambiguation=request.disambiguation
        )
        return response
    except Exception:
        logger.exception("GenAI advisor failed")
        raise HTTPException(status_code=500, detail="GenAI advisor failed.")

@app.post("/send-telegram-alert")
def send_telegram_alert(request: TelegramAlertRequest):
    """
    Dispatches a free instant emergency Telegram notification to field operators via @HydroTwinBot.
    """
    try:
        msg = notifications.format_telegram_leak_alert(
            leak_node_id=request.leak_node_id or "12",
            leak_area=request.leak_area or 0.005,
            pressure_drop=request.pressure_drop or 26.4,
            confidence=request.confidence or 96.4,
            temperature=request.temperature or 28.0
        )
        result = notifications.send_telegram_alert(message=msg)
        return result
    except Exception:
        logger.exception("Telegram notification dispatch failed")
        raise HTTPException(status_code=500, detail="Telegram notification dispatch failed.")

@app.get("/ai-incidents")
def get_ai_incidents(limit: int = Query(20, ge=1, le=500)):
    """
    Retrieves recent SQLite incident logs and operator advisory history.
    """
    try:
        incidents = genai.get_recent_incidents(limit=limit)
        return {"status": "success", "count": len(incidents), "incidents": incidents}
    except Exception:
        logger.exception("Failed to fetch incident logs")
        raise HTTPException(status_code=500, detail="Failed to fetch incident logs.")

class CreateEventRequest(BaseModel):
    event_type: str
    severity: Optional[str] = "NORMAL"
    node_id: Optional[str] = None
    leak_area: Optional[float] = None
    pressure_drop: Optional[float] = None
    confidence: Optional[float] = None
    details: Optional[str] = None
    simulation_hour: Optional[int] = 12

@app.get("/events")
def get_events(limit: int = Query(50, ge=1, le=500)):
    """
    Retrieves chronological event logs with timestamps (leak detections, resets, surges).
    """
    try:
        events = genai.get_recent_events(limit=limit)
        return {"status": "success", "count": len(events), "events": events}
    except Exception:
        logger.exception("Failed to fetch events")
        raise HTTPException(status_code=500, detail="Failed to fetch events.")

@app.post("/events")
def create_event(req: CreateEventRequest):
    """
    Logs an operational or simulation event into the persistent event log.
    """
    try:
        event = genai.log_event(
            event_type=req.event_type,
            severity=req.severity or "NORMAL",
            node_id=req.node_id,
            leak_area=req.leak_area,
            pressure_drop=req.pressure_drop,
            confidence=req.confidence,
            details=req.details,
            simulation_hour=req.simulation_hour or 12
        )
        return {"status": "success", "event": event}
    except Exception:
        logger.exception("Failed to log event")
        raise HTTPException(status_code=500, detail="Failed to log event.")

if __name__ == "__main__":
    uvicorn.run("app:app", host="127.0.0.1", port=8000, reload=True)
