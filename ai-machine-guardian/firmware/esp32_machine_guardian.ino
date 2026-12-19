/*
 * AI Machine Guardian ESP32 firmware starter.
 * Transport: Wi-Fi to MQTT. A 4G router/hotspot can provide connectivity.
 * Analog conversions are placeholders: calibrate for the exact transducers.
 * NEVER connect mains/motor voltage directly to ESP32 pins.
 */
#include <WiFi.h>
#include <PubSubClient.h>
const char* WIFI_SSID = "CHANGE_ME";
const char* WIFI_PASSWORD = "CHANGE_ME";
const char* MQTT_HOST = "192.168.1.10";
const uint16_t MQTT_PORT = 1883;
const char* MQTT_USER = "guardian_device";
const char* MQTT_PASSWORD = "CHANGE_ME";
const char* DEVICE_ID = "esp32-machine-001";
const char* MACHINE_NAME = "Demo motor";
constexpr int VIBRATION_PIN=34, CURRENT_PIN=35, TEMP_PIN=32, VOLTAGE_PIN=33;
constexpr uint32_t INTERVAL_MS=5000;
constexpr float ADC_REF=3.3f, ADC_MAX=4095.0f;
WiFiClient net;
PubSubClient mqtt(net);
uint32_t lastSend=0;

float avgVoltage(int pin) {
  uint32_t total=0;
  for(int i=0;i<32;i++){ total+=analogRead(pin); delayMicroseconds(250); }
  return (total/32.0f)*ADC_REF/ADC_MAX;
}
float vibrationRmsPlaceholder() {
  const int n=128; float samples[n], mean=0;
  for(int i=0;i<n;i++){ samples[i]=analogRead(VIBRATION_PIN); mean+=samples[i]; delayMicroseconds(500); }
  mean/=n; float sum=0;
  for(float x:samples) sum+=(x-mean)*(x-mean);
  return sqrt(sum/n)*ADC_REF/ADC_MAX; // volts RMS, NOT calibrated g
}
float currentPlaceholder() {
  return fabs(avgVoltage(CURRENT_PIN)-1.65f)/0.100f; // configure sensor zero/sensitivity
}
void ensureWiFi() {
  if(WiFi.status()==WL_CONNECTED) return;
  WiFi.mode(WIFI_STA); WiFi.begin(WIFI_SSID,WIFI_PASSWORD);
  while(WiFi.status()!=WL_CONNECTED) delay(500);
}
void ensureMqtt() {
  while(!mqtt.connected()) {
    String id=String(DEVICE_ID)+"-"+String((uint32_t)ESP.getEfuseMac(),HEX);
    if(mqtt.connect(id.c_str(),MQTT_USER,MQTT_PASSWORD)) break;
    delay(3000);
  }
}
void setup() {
  Serial.begin(115200); analogReadResolution(12);
  ensureWiFi(); mqtt.setServer(MQTT_HOST,MQTT_PORT); mqtt.setBufferSize(512);
}
void loop() {
  ensureWiFi(); if(!mqtt.connected()) ensureMqtt(); mqtt.loop();
  uint32_t now=millis();
  if(now-lastSend<INTERVAL_MS) return;
  lastSend=now;
  float vib=vibrationRmsPlaceholder();
  float temp=avgVoltage(TEMP_PIN)*100.0f; // LM35-style example only
  float current=currentPlaceholder();
  float voltage=avgVoltage(VOLTAGE_PIN)*100.0f; // divider scale must be calibrated
  float rpm=0; // add isolated Hall/optical tachometer input
  char payload[384];
  snprintf(payload,sizeof(payload),
    "{\"device_id\":\"%s\",\"machine_name\":\"%s\",\"vibration_g\":%.4f,"
    "\"temperature_c\":%.2f,\"current_a\":%.3f,\"voltage_v\":%.2f,\"rpm\":%.1f}",
    DEVICE_ID,MACHINE_NAME,vib,temp,current,voltage,rpm);
  String topic=String("machine-guardian/")+DEVICE_ID+"/telemetry";
  Serial.println(mqtt.publish(topic.c_str(),payload)?"Telemetry sent":"MQTT publish failed");
}
