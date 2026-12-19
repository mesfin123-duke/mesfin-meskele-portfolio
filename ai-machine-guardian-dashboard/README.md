# AI Machine Guardian — Dashboard

A responsive industrial machine condition-monitoring dashboard prototype.

## Features

- Overview of registered assets, machine health and active alerts.
- Machine selector for three demonstration assets.
- Vibration, temperature, current and RPM telemetry cards.
- Vibration trend chart powered by Chart.js.
- Simulated sensor updates and event feed.
- CSV export of the current demonstration readings.
- Responsive layout for desktop, tablet and mobile.

## Run locally

No build step is required.

1. Download or clone the repository.
2. Open \`ai-machine-guardian-dashboard/index.html\` in a modern browser.
3. For a local development server, run:

\`\`\`bash
cd ai-machine-guardian-dashboard
python -m http.server 8000
\`\`\`

Then visit \`http://localhost:8000\`.

## Important prototype note

All values are simulated in the browser. This dashboard is not connected to an ESP32, 4G modem, sensor device, MQTT broker or AI inference service. The health score and thresholds are illustrative only and must not be used for safety-critical maintenance decisions.

## Planned integration

- ESP32-S3 sensor firmware.
- 4G LTE telemetry transport.
- MQTT broker and authenticated device ingestion API.
- Time-series database and historical queries.
- Validated anomaly-detection and fault-classification models.
- User authentication, device provisioning and alert delivery.

## Repository location

This dashboard is stored in the \`ai-machine-guardian-dashboard/\` directory of the portfolio repository.
