"""AI Machine Guardian telemetry API: validated ingestion, SQLite storage and demo condition rules."""
from __future__ import annotations
import json, os, sqlite3, threading
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from fastapi import FastAPI, Header, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field
import paho.mqtt.client as mqtt

DB_PATH = Path(os.getenv("DATABASE_PATH", "./data/telemetry.db"))
API_KEY = os.getenv("INGEST_API_KEY", "")
MQTT_HOST = os.getenv("MQTT_HOST", "")
MQTT_PORT = int(os.getenv("MQTT_PORT", "1883"))
MQTT_TOPIC = os.getenv("MQTT_TOPIC", "machine-guardian/+/telemetry")

class Telemetry(BaseModel):
    model_config = ConfigDict(extra="forbid")
    device_id: str = Field(min_length=2, max_length=64, pattern=r"^[A-Za-z0-9_.-]+$")
    machine_name: str = Field(default="Unnamed machine", max_length=100)
    timestamp: datetime | None = None
    vibration_g: float = Field(ge=0, le=100)
    temperature_c: float = Field(ge=-40, le=250)
    current_a: float = Field(ge=0, le=2000)
    voltage_v: float = Field(ge=0, le=2000)
    rpm: float = Field(ge=0, le=100000)
    humidity_pct: float | None = Field(default=None, ge=0, le=100)
    sound_db: float | None = Field(default=None, ge=0, le=200)

def connect_db():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(DB_PATH, check_same_thread=False)
    db.row_factory = sqlite3.Row
    db.execute("""CREATE TABLE IF NOT EXISTS telemetry (
      id INTEGER PRIMARY KEY AUTOINCREMENT, device_id TEXT NOT NULL,
      machine_name TEXT NOT NULL, timestamp TEXT NOT NULL, vibration_g REAL NOT NULL,
      temperature_c REAL NOT NULL, current_a REAL NOT NULL, voltage_v REAL NOT NULL,
      rpm REAL NOT NULL, humidity_pct REAL, sound_db REAL, health_score INTEGER NOT NULL,
      severity TEXT NOT NULL, anomalies TEXT NOT NULL)""")
    db.commit()
    return db

DB = connect_db()
DB_LOCK = threading.Lock()

def assess(data: Telemetry):
    """Illustrative fixed limits only; validate thresholds for each machine."""
    checks = [
      (data.vibration_g > 1.5, "High vibration"),
      (data.temperature_c > 80, "High temperature"),
      (data.current_a > 30, "High current"),
      (data.voltage_v < 180 or data.voltage_v > 260, "Voltage outside demo range"),
      (data.rpm > 6000, "RPM above demo range"),
      (data.humidity_pct is not None and data.humidity_pct > 85, "High humidity"),
      (data.sound_db is not None and data.sound_db > 95, "High sound level")]
    flags = [label for failed, label in checks if failed]
    score = max(0, 100 - 18 * len(flags))
    severity = "critical" if len(flags) >= 3 else "warning" if flags else "normal"
    return score, severity, flags

def save_telemetry(item: Telemetry):
    stamp = item.timestamp or datetime.now(timezone.utc)
    if stamp.tzinfo is None:
        stamp = stamp.replace(tzinfo=timezone.utc)
    score, severity, flags = assess(item)
    values = item.model_dump()
    values["timestamp"] = stamp.astimezone(timezone.utc).isoformat()
    with DB_LOCK:
        cur = DB.execute("""INSERT INTO telemetry
          (device_id,machine_name,timestamp,vibration_g,temperature_c,current_a,voltage_v,
           rpm,humidity_pct,sound_db,health_score,severity,anomalies)
          VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)""",
          (values["device_id"],values["machine_name"],values["timestamp"],
           values["vibration_g"],values["temperature_c"],values["current_a"],
           values["voltage_v"],values["rpm"],values["humidity_pct"],values["sound_db"],
           score,severity,json.dumps(flags)))
        DB.commit()
    return {"id":cur.lastrowid,**values,"health_score":score,"severity":severity,"anomalies":flags}

def require_key(key):
    if API_KEY and key != API_KEY:
        raise HTTPException(status_code=401, detail="Invalid or missing API key")

def on_mqtt_message(_client, _userdata, msg):
    try:
        payload = json.loads(msg.payload.decode("utf-8"))
        save_telemetry(Telemetry.model_validate(payload))
    except Exception as exc:
        print(f"Rejected MQTT message on {msg.topic}: {exc}")

@asynccontextmanager
async def lifespan(_app):
    client = None
    if MQTT_HOST:
        client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2, client_id="machine-guardian-api")
        username, password = os.getenv("MQTT_USERNAME"), os.getenv("MQTT_PASSWORD")
        if username:
            client.username_pw_set(username, password)
        client.on_message = on_mqtt_message
        client.connect(MQTT_HOST, MQTT_PORT, keepalive=60)
        client.subscribe(MQTT_TOPIC)
        client.loop_start()
    yield
    if client:
        client.loop_stop()
        client.disconnect()

app = FastAPI(title="AI Machine Guardian API", version="1.0.0",
              description="Industrial telemetry ingestion and prototype condition assessment.",
              lifespan=lifespan)

@app.get("/health")
def health():
    return {"status":"ok","service":"ai-machine-guardian-api"}

@app.post("/api/v1/telemetry", status_code=201)
def ingest(item: Telemetry, x_api_key: str | None = Header(default=None)):
    require_key(x_api_key)
    return save_telemetry(item)

@app.get("/api/v1/telemetry")
def history(device_id: str | None = None, limit: int = Query(default=100, ge=1, le=1000)):
    sql = "SELECT * FROM telemetry"
    args: tuple[Any,...] = ()
    if device_id:
        sql += " WHERE device_id=?"
        args = (device_id,)
    sql += " ORDER BY id DESC LIMIT ?"
    with DB_LOCK:
        rows = DB.execute(sql, (*args,limit)).fetchall()
    result = []
    for row in rows:
        entry = dict(row)
        entry["anomalies"] = json.loads(entry["anomalies"])
        result.append(entry)
    return {"count":len(result),"items":result}

@app.get("/api/v1/devices")
def devices():
    with DB_LOCK:
        rows = DB.execute("""SELECT device_id,machine_name,MAX(timestamp) AS last_seen,
          MAX(id) AS latest_id FROM telemetry GROUP BY device_id ORDER BY device_id""").fetchall()
        result = []
        for row in rows:
            latest = DB.execute("SELECT health_score,severity FROM telemetry WHERE id=?",
                                (row["latest_id"],)).fetchone()
            result.append({**dict(row),**dict(latest)})
    return {"items":result}
