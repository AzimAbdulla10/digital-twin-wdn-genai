import ai
from notifications import format_telegram_leak_alert


def test_root_reports_online(client):
    assert client.get("/").json()["status"] == "online"


def test_network_lists_all_junctions(client):
    topology = client.get("/network").json()
    node_ids = {node["id"] for node in topology["nodes"]}
    assert set(ai.JUNCTIONS) <= node_ids


def test_baseline_simulation_covers_the_day_without_a_leak(client):
    sim = client.get("/simulate", params={"temp": 24.0, "is_weekend": 0}).json()
    assert len(sim["pressures"]["11"]) == 25  # hours 0 to 24
    assert sim["ai_detection"]["is_leak"] is False


def test_leak_at_a_junction_is_detected_alerted_and_logged(client, telegram_calls):
    res = client.post("/inject-leak", json={"node_id": "12", "leak_area": 0.01})
    assert res.status_code == 200
    detection = res.json()["ai_detection"]
    assert detection["is_leak"] is True
    assert len(telegram_calls) == 1

    events = client.get("/events").json()["events"]
    assert events[0]["event_type"] == "LEAK_DETECTED"


def test_leak_outside_the_junctions_is_rejected(client):
    res = client.post("/inject-leak", json={"node_id": "9"})
    assert res.status_code == 422


def test_events_round_trip(client):
    client.post("/events", json={"event_type": "EQUILIBRIUM_RESTORED", "details": "reset"})
    events = client.get("/events", params={"limit": 5}).json()["events"]
    assert [e["event_type"] for e in events] == ["EQUILIBRIUM_RESTORED"]


def test_forecast_has_24_hourly_points(client):
    forecast = client.get("/forecast-demand", params={"temp": 30.0}).json()
    assert [p["hour_int"] for p in forecast["forecast_24h"]] == list(range(24))


def test_equal_pressures_are_not_a_leak():
    pressures = {j: 80.0 for j in ai.JUNCTIONS}
    assert ai.predict_leak(pressures, pressures)["is_leak"] is False


def test_telegram_alert_names_the_junction():
    assert "Junction J12" in format_telegram_leak_alert(leak_node_id="12")
