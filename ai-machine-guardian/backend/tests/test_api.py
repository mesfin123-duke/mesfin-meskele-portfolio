from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

def test_health_endpoint():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"

def test_invalid_telemetry_is_rejected():
    response = client.post("/api/v1/telemetry", json={
        "device_id":"test-device","vibration_g":-1,"temperature_c":30,
        "current_a":2,"voltage_v":230,"rpm":1200
    })
    assert response.status_code == 422
