/*
 * JenyOS POC – ESP32 + MAX31865 (PT100) + M18 proximity RPM -> Wi-Fi -> JenyOS API
 *
 * Libraries (Arduino Library Manager): "Adafruit MAX31865 library"
 * Board: any ESP32 dev board (Arduino-ESP32 core)
 *
 * WIRING (MAX31865 breakout, SPI):
 *   MAX31865  ESP32
 *   VIN       3V3
 *   GND       GND
 *   CLK       GPIO18
 *   SDO       GPIO19   (MISO)
 *   SDI       GPIO23   (MOSI)
 *   CS        GPIO5
 *   Solder the breakout's 2/3-wire jumper to match your PT100 (this sketch assumes 3-wire).
 *   PT100 on the RTD+/RTD- terminals (F+/F- for 4-wire).
 *
 * RPM INPUT (M18 inductive sensor is typically 24 V - NEVER wire it to the ESP32 directly):
 *   Sensor signal (24 V) -> series resistor sized for the optocoupler LED (e.g. ~2.2k for 24 V)
 *                        -> optocoupler LED (PC817 or similar) -> sensor 0 V
 *   Optocoupler transistor: collector -> GPIO27, emitter -> GND, with INPUT_PULLUP (set below).
 *   A pulse = the transistor pulls GPIO27 LOW. Check the sensor type (NPN/PNP) so the LED actually
 *   lights when the sensor is triggered.
 */
#include <WiFi.h>
#include <HTTPClient.h>
#include <SPI.h>
#include <Adafruit_MAX31865.h>

// ====== CONFIGURE THESE ======
const char* WIFI_SSID     = "YOUR_WIFI";
const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";
// The computer running the JenyOS server (same Wi-Fi network). Port 5080.
const char* API_URL       = "http://192.168.1.50:5080/api/poc-sensor/readings";
// Copy SENSOR_DEVICE_KEY from the project's .env file
const char* DEVICE_KEY    = "PASTE_SENSOR_DEVICE_KEY_HERE";
const char* DEVICE_ID     = "esp32-01";

const float RREF          = 430.0;   // 430 for PT100 boards (4300 for PT1000)
const float RNOMINAL      = 100.0;   // 100 for PT100 (1000 for PT1000)
const int   PULSES_PER_REV = 1;      // targets (bolts/teeth) the sensor sees per revolution
const uint32_t SAMPLE_MS  = 2000;    // send interval
// =============================

const int PIN_RPM = 27;
const int PIN_CS  = 5;

Adafruit_MAX31865 rtd(PIN_CS);  // hardware SPI: CLK 18, SDO 19, SDI 23

volatile uint32_t pulseCount = 0;
volatile uint32_t lastPulseUs = 0;

void IRAM_ATTR onPulse() {
  uint32_t now = micros();
  if (now - lastPulseUs > 500) {  // 0.5 ms debounce (limits to ~120k pulses/min)
    pulseCount++;
    lastPulseUs = now;
  }
}

void connectWifi() {
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  Serial.print("Wi-Fi");
  while (WiFi.status() != WL_CONNECTED) { delay(500); Serial.print("."); }
  Serial.println(WiFi.localIP());
}

void setup() {
  Serial.begin(115200);
  rtd.begin(MAX31865_3WIRE);  // MAX31865_2WIRE / _4WIRE if your RTD differs
  pinMode(PIN_RPM, INPUT_PULLUP);
  attachInterrupt(digitalPinToInterrupt(PIN_RPM), onPulse, FALLING);
  connectWifi();
}

void loop() {
  static uint32_t windowStart = millis();
  if (millis() - windowStart < SAMPLE_MS) return;

  // RPM from the pulses counted in this window
  noInterrupts();
  uint32_t pulses = pulseCount;
  pulseCount = 0;
  interrupts();
  uint32_t elapsed = millis() - windowStart;
  windowStart = millis();
  float rpm = (pulses / (float)PULSES_PER_REV) * (60000.0f / elapsed);

  // Temperature; skip the sample on a sensor fault (broken wire, short...)
  float tempC = rtd.temperature(RNOMINAL, RREF);
  uint8_t fault = rtd.readFault();
  if (fault) {
    Serial.printf("RTD fault 0x%02X - sample skipped\n", fault);
    rtd.clearFault();
    return;
  }

  if (WiFi.status() != WL_CONNECTED) connectWifi();

  HTTPClient http;
  http.begin(API_URL);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("X-Device-Key", DEVICE_KEY);
  char body[160];
  snprintf(body, sizeof(body), "{\"temperatureC\":%.2f,\"rpm\":%.0f,\"deviceId\":\"%s\"}", tempC, rpm, DEVICE_ID);
  int code = http.POST(body);
  Serial.printf("%s -> HTTP %d\n", body, code);
  http.end();
}

