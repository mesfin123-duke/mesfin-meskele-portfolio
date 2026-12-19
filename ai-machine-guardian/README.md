# AI Machine Guardian

Industrial condition-monitoring and predictive-maintenance research prototype.

This folder contains a FastAPI telemetry service, MQTT ingestion, SQLite persistence, ESP32 firmware scaffold, Docker deployment files and basic API tests. The browser dashboard is in the sibling folder ai-machine-guardian-dashboard.

## Architecture

Sensors and isolated signal conditioning -> ESP32 -> Wi-Fi or 4G router -> MQTT broker -> FastAPI -> SQLite -> dashboard and analytics.

## Included

- FastAPI REST API with validated telemetry schema.
- MQTT subscriber for live device messages.
- SQLite telemetry persistence and device/history endpoints.
- Transparent rule-based demo condition assessment.
- ESP32 Arduino firmware scaffold for vibration, temperature, current and voltage channels.
- Docker Compose stack with Mosquitto and API.
- Basic API tests.

## Start locally with Docker

1. Install Docker Desktop or Docker Engine with Compose.
2. Create the Mosquitto password file before starting the stack. With Mosquitto tools installed, run these commands from this folder:

       mkdir -p mosquitto
       mosquitto_passwd -c mosquitto/passwd guardian_api
       mosquitto_passwd mosquitto/passwd guardian_device

   Set passwords when prompted. Use the guardian_api password in the API environment and the guardian_device password in the ESP32 firmware. Do not commit the password file.

3. Edit docker-compose.yml and replace CHANGE_ME values with strong unique secrets.
4. Start the services:

       docker compose up --build -d

5. Open API documentation at http://localhost:8000/docs and health check at http://localhost:8000/health.

## HTTP telemetry example

Send a POST request to http://localhost:8000/api/v1/telemetry with Content-Type application/json and X-API-Key set to the configured INGEST_API_KEY. Example body:

    {
      "device_id": "esp32-machine-001",
      "machine_name": "Demo motor",
      "vibration_g": 0.12,
      "temperature_c": 42.5,
      "current_a": 3.2,
      "voltage_v": 230,
      "rpm": 1450,
      "humidity_pct": 45,
      "sound_db": 63
    }

History endpoint: GET /api/v1/telemetry?device_id=esp32-machine-001&limit=50

Device endpoint: GET /api/v1/devices

## ESP32 firmware

Open firmware/esp32_machine_guardian.ino in Arduino IDE. Install the ESP32 board package and PubSubClient library. Configure Wi-Fi, MQTT host, username, password, device identity and pins.

The sketch currently uses placeholder analog conversion functions. Vibration output is voltage RMS, not calibrated acceleration in g. Temperature assumes an LM35-style output. Current and voltage scaling are examples only. RPM remains zero until an isolated Hall or optical tachometer is added. Update the firmware and backend schema mapping after selecting exact sensors.

A 4G router or hotspot can provide network access. Direct SIM7600/SIM800 cellular modem control is not implemented in this starter.

## Python development and tests

From the backend directory:

    python -m venv .venv
    # Windows: .venv\Scripts\activate
    # Linux/macOS: source .venv/bin/activate
    pip install -r requirements.txt
    uvicorn app.main:app --reload

Run tests from backend with pytest.

## Important engineering and safety limitations

- Health score thresholds are illustrative fixed rules, not a trained or validated predictive-maintenance model.
- The firmware is a hardware integration scaffold, not a calibrated measurement instrument.
- Use appropriately rated isolated voltage/current transducers, signal conditioning, fusing and protective enclosures. Never connect mains or motor-drive outputs directly to ESP32 pins.
- Do not use this prototype for machine protection, personnel safety, automatic shutdown or maintenance decisions without validation.
- Before internet deployment add TLS, per-device credentials/certificates, MQTT ACLs, rate limits, audit logs, retention policies, backups, monitoring and secure secret management.
- Validate thresholds and models against labelled data for each machine type and operating regime.

## Roadmap

1. Confirm sensor models and pin-level electrical interfaces.
2. Implement calibrated sampling, filtering and RPM pickup.
3. Add direct cellular modem support and TLS MQTT.
4. Move production storage to PostgreSQL/TimescaleDB and add user/device access control.
5. Train and validate machine-specific anomaly and fault-classification models using labelled operational data.
6. Connect the dashboard to live API data and implement alert delivery.

## License

Choose and add a license once project ownership and reuse terms are agreed.
