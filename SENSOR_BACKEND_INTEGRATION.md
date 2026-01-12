# IoT Sensor Backend Integration Guide

## Overview

This guide explains how to connect real IoT sensors (soil moisture, temperature, humidity, etc.) to your YCD Farmer Guide app.

## Architecture

```
IoT Sensors → IoT Gateway/Hub → Backend API → Mobile App
     ↓                               ↓              ↓
  ESP32/Arduino            Node.js/Express    React Native
  Physical Sensors         PostgreSQL DB      SensorDashboard
```

## Backend API Endpoints Needed

### 1. Get Farm Sensors

```http
GET /api/sensors/farm/:farmId
```

**Response:**

```json
[
  {
    "id": "sensor-123",
    "name": "Tomato Field Moisture",
    "type": "soil_moisture",
    "unit": "%",
    "farmId": "farm-456",
    "isActive": true,
    "lastReading": {
      "value": 62,
      "timestamp": "2026-01-12T14:30:00Z",
      "status": "normal"
    }
  }
]
```

### 2. Get Latest Readings

```http
GET /api/sensors/farm/:farmId/latest
```

**Response:**

```json
[
  {
    "id": "reading-789",
    "sensorId": "sensor-123",
    "type": "soil_moisture",
    "value": 62,
    "unit": "%",
    "timestamp": "2026-01-12T14:30:00Z",
    "status": "normal",
    "farmId": "farm-456"
  }
]
```

### 3. Get Sensor History

```http
GET /api/sensors/:sensorId/history?hours=24
```

**Response:**

```json
[
  {
    "timestamp": "2026-01-12T14:00:00Z",
    "value": 65
  },
  {
    "timestamp": "2026-01-12T15:00:00Z",
    "value": 62
  }
]
```

### 4. Get Active Alerts

```http
GET /api/sensors/farm/:farmId/alerts
```

**Response:**

```json
[
  {
    "id": "alert-001",
    "sensorId": "sensor-123",
    "type": "low",
    "message": "Tank level is low (45%). Consider refilling soon.",
    "threshold": 30,
    "actualValue": 45,
    "timestamp": "2026-01-12T14:30:00Z"
  }
]
```

### 5. Submit Sensor Reading (For IoT devices)

```http
POST /api/sensors/:sensorId/reading
Content-Type: application/json

{
  "value": 62,
  "timestamp": "2026-01-12T14:30:00Z"
}
```

## Backend Implementation (Node.js/Express)

### 1. Database Schema

```sql
-- Sensors table
CREATE TABLE sensors (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    farm_id UUID REFERENCES farms(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    type VARCHAR(50) NOT NULL, -- 'soil_moisture', 'temperature', etc.
    unit VARCHAR(20) NOT NULL,
    device_id VARCHAR(255), -- Physical device identifier
    is_active BOOLEAN DEFAULT true,
    min_threshold DECIMAL(10,2),
    max_threshold DECIMAL(10,2),
    critical_min DECIMAL(10,2),
    critical_max DECIMAL(10,2),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Sensor readings table
CREATE TABLE sensor_readings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sensor_id UUID REFERENCES sensors(id) ON DELETE CASCADE,
    value DECIMAL(10,2) NOT NULL,
    status VARCHAR(20) DEFAULT 'normal', -- 'normal', 'warning', 'critical'
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_sensor_timestamp (sensor_id, timestamp DESC)
);

-- Sensor alerts table
CREATE TABLE sensor_alerts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sensor_id UUID REFERENCES sensors(id) ON DELETE CASCADE,
    type VARCHAR(20) NOT NULL, -- 'low', 'high', 'critical'
    message TEXT NOT NULL,
    threshold DECIMAL(10,2),
    actual_value DECIMAL(10,2),
    is_resolved BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    resolved_at TIMESTAMP
);
```

### 2. Controller Implementation

```javascript
// backend/src/controllers/sensorController.js
const db = require("../config/database");

// Get all sensors for a farm
exports.getFarmSensors = async (req, res) => {
  try {
    const { farmId } = req.params;

    const sensors = await db.query(
      `
      SELECT s.*, 
             sr.value as last_value,
             sr.timestamp as last_reading_time,
             sr.status as last_status
      FROM sensors s
      LEFT JOIN LATERAL (
        SELECT value, timestamp, status
        FROM sensor_readings
        WHERE sensor_id = s.id
        ORDER BY timestamp DESC
        LIMIT 1
      ) sr ON true
      WHERE s.farm_id = $1 AND s.is_active = true
      ORDER BY s.created_at
    `,
      [farmId]
    );

    res.json(sensors.rows);
  } catch (error) {
    console.error("Error fetching sensors:", error);
    res.status(500).json({ error: "Failed to fetch sensors" });
  }
};

// Get latest readings
exports.getLatestReadings = async (req, res) => {
  try {
    const { farmId } = req.params;

    const readings = await db.query(
      `
      SELECT DISTINCT ON (sr.sensor_id)
             sr.id,
             sr.sensor_id,
             s.type,
             sr.value,
             s.unit,
             sr.timestamp,
             sr.status,
             s.farm_id
      FROM sensor_readings sr
      JOIN sensors s ON s.id = sr.sensor_id
      WHERE s.farm_id = $1 AND s.is_active = true
      ORDER BY sr.sensor_id, sr.timestamp DESC
    `,
      [farmId]
    );

    res.json(readings.rows);
  } catch (error) {
    console.error("Error fetching latest readings:", error);
    res.status(500).json({ error: "Failed to fetch readings" });
  }
};

// Get sensor history
exports.getSensorHistory = async (req, res) => {
  try {
    const { sensorId } = req.params;
    const hours = parseInt(req.query.hours) || 24;

    const history = await db.query(
      `
      SELECT timestamp, value
      FROM sensor_readings
      WHERE sensor_id = $1
        AND timestamp >= NOW() - INTERVAL '${hours} hours'
      ORDER BY timestamp ASC
    `,
      [sensorId]
    );

    res.json(history.rows);
  } catch (error) {
    console.error("Error fetching sensor history:", error);
    res.status(500).json({ error: "Failed to fetch history" });
  }
};

// Get active alerts
exports.getSensorAlerts = async (req, res) => {
  try {
    const { farmId } = req.params;

    const alerts = await db.query(
      `
      SELECT a.*
      FROM sensor_alerts a
      JOIN sensors s ON s.id = a.sensor_id
      WHERE s.farm_id = $1 
        AND a.is_resolved = false
      ORDER BY a.created_at DESC
      LIMIT 10
    `,
      [farmId]
    );

    res.json(alerts.rows);
  } catch (error) {
    console.error("Error fetching alerts:", error);
    res.status(500).json({ error: "Failed to fetch alerts" });
  }
};

// Submit sensor reading (called by IoT devices)
exports.submitReading = async (req, res) => {
  try {
    const { sensorId } = req.params;
    const { value, timestamp } = req.body;

    // Get sensor thresholds
    const sensor = await db.query("SELECT * FROM sensors WHERE id = $1", [
      sensorId,
    ]);

    if (sensor.rows.length === 0) {
      return res.status(404).json({ error: "Sensor not found" });
    }

    const sensorData = sensor.rows[0];

    // Determine status
    let status = "normal";
    if (value < sensorData.critical_min || value > sensorData.critical_max) {
      status = "critical";
    } else if (
      value < sensorData.min_threshold ||
      value > sensorData.max_threshold
    ) {
      status = "warning";
    }

    // Insert reading
    const reading = await db.query(
      `
      INSERT INTO sensor_readings (sensor_id, value, status, timestamp)
      VALUES ($1, $2, $3, $4)
      RETURNING *
    `,
      [sensorId, value, status, timestamp || new Date()]
    );

    // Create alert if needed
    if (status !== "normal") {
      await createAlert(sensorId, status, value, sensorData);
    }

    // Emit WebSocket event for real-time update
    req.io.to(`farm_${sensorData.farm_id}`).emit("SENSOR_UPDATE", {
      sensorId,
      reading: reading.rows[0],
    });

    res.json(reading.rows[0]);
  } catch (error) {
    console.error("Error submitting reading:", error);
    res.status(500).json({ error: "Failed to submit reading" });
  }
};

// Helper function to create alerts
async function createAlert(sensorId, type, value, sensorData) {
  let message = "";
  let threshold = 0;

  if (type === "critical") {
    if (value < sensorData.critical_min) {
      message = `${sensorData.name} is critically low (${value}${sensorData.unit})`;
      threshold = sensorData.critical_min;
    } else {
      message = `${sensorData.name} is critically high (${value}${sensorData.unit})`;
      threshold = sensorData.critical_max;
    }
  } else if (type === "warning") {
    if (value < sensorData.min_threshold) {
      message = `${sensorData.name} is below normal (${value}${sensorData.unit})`;
      threshold = sensorData.min_threshold;
    } else {
      message = `${sensorData.name} is above normal (${value}${sensorData.unit})`;
      threshold = sensorData.max_threshold;
    }
  }

  await db.query(
    `
    INSERT INTO sensor_alerts (sensor_id, type, message, threshold, actual_value)
    VALUES ($1, $2, $3, $4, $5)
  `,
    [sensorId, type, message, threshold, value]
  );
}
```

### 3. Routes

```javascript
// backend/src/routes/sensorRoutes.js
const express = require("express");
const router = express.Router();
const sensorController = require("../controllers/sensorController");
const { authenticate } = require("../middleware/auth");

// Protected routes (require authentication)
router.get("/farm/:farmId", authenticate, sensorController.getFarmSensors);
router.get(
  "/farm/:farmId/latest",
  authenticate,
  sensorController.getLatestReadings
);
router.get(
  "/:sensorId/history",
  authenticate,
  sensorController.getSensorHistory
);
router.get(
  "/farm/:farmId/alerts",
  authenticate,
  sensorController.getSensorAlerts
);

// Public route for IoT devices (use API key authentication)
router.post(
  "/:sensorId/reading",
  authenticateDevice,
  sensorController.submitReading
);

module.exports = router;
```

## IoT Device Integration

### Arduino/ESP32 Code Example

```cpp
#include <WiFi.h>
#include <HTTPClient.h>
#include <DHT.h>

// WiFi credentials
const char* ssid = "YOUR_WIFI_SSID";
const char* password = "YOUR_WIFI_PASSWORD";

// API configuration
const char* serverUrl = "https://your-api.com/api/sensors";
const char* apiKey = "YOUR_DEVICE_API_KEY";
const char* sensorId = "sensor-123";

// Sensor pins
#define DHTPIN 4
#define SOIL_MOISTURE_PIN 34

DHT dht(DHTPIN, DHT22);

void setup() {
  Serial.begin(115200);
  WiFi.begin(ssid, password);

  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }

  Serial.println("\nWiFi connected");
  dht.begin();
}

void loop() {
  // Read sensors
  float temperature = dht.readTemperature();
  float humidity = dht.readHumidity();
  int soilMoisture = map(analogRead(SOIL_MOISTURE_PIN), 0, 4095, 0, 100);

  // Send temperature
  sendReading("temperature", temperature);
  delay(1000);

  // Send humidity
  sendReading("humidity", humidity);
  delay(1000);

  // Send soil moisture
  sendReading("soil_moisture", soilMoisture);

  // Wait 30 seconds before next reading
  delay(30000);
}

void sendReading(const char* type, float value) {
  if (WiFi.status() == WL_CONNECTED) {
    HTTPClient http;

    String url = String(serverUrl) + "/" + sensorId + "/reading";
    http.begin(url);
    http.addHeader("Content-Type", "application/json");
    http.addHeader("X-API-Key", apiKey);

    String payload = "{\"value\":" + String(value) + ",\"timestamp\":\"" + getTimestamp() + "\"}";

    int httpCode = http.POST(payload);

    if (httpCode > 0) {
      Serial.printf("%s: %.2f - Status: %d\n", type, value, httpCode);
    } else {
      Serial.printf("Error sending %s\n", type);
    }

    http.end();
  }
}

String getTimestamp() {
  // Use NTP or RTC for accurate timestamp
  // For now, return empty string and let backend use server time
  return "";
}
```

## Using the Real Sensor Service

To switch from mock data to real sensors:

1. **Replace the SensorDashboardScreen:**

   ```bash
   cd frontend/src/screens
   mv SensorDashboardScreen.tsx SensorDashboardScreen_MOCK.tsx
   mv SensorDashboardScreen_REAL.tsx SensorDashboardScreen.tsx
   ```

2. **The new screen automatically:**
   - Fetches real sensor data from your API
   - Falls back to mock data if API fails
   - Shows a "Demo Mode" banner when using mock data
   - Auto-refreshes every 30 seconds
   - Supports pull-to-refresh

## WebSocket Real-Time Updates

Add to your `SocketContext.tsx`:

```typescript
useEffect(() => {
  const farmId = user?.farms?.[0]?.id;
  if (farmId) {
    socket.emit("join_farm", farmId);

    socket.on("SENSOR_UPDATE", (data) => {
      // Update sensor data in real-time
      console.log("Sensor update received:", data);
      // Trigger UI update
    });
  }
}, [user]);
```

## Testing

1. **Test with Postman:**

   ```bash
   POST http://your-api.com/api/sensors/sensor-123/reading
   Content-Type: application/json
   X-API-Key: your-device-api-key

   {
     "value": 65,
     "timestamp": "2026-01-12T14:30:00Z"
   }
   ```

2. **Monitor logs:**

   ```bash
   # Backend
   npm run dev

   # Watch for sensor readings in console
   ```

3. **Test in app:**
   - Open Monitor tab
   - Go to Sensors tab
   - Pull to refresh
   - Should see real data from your API

## Troubleshooting

**No data showing:**

- Check backend API is running
- Verify farm ID is correct
- Check network connectivity
- Look for errors in console

**Sensors not updating:**

- Verify IoT devices are sending data
- Check database for recent readings
- Ensure WebSocket connection is active

**Wrong values:**

- Calibrate sensors using calibration endpoint
- Check sensor wiring and connections
- Verify unit conversions in code

## Next Steps

1. Deploy backend API to cloud (Heroku, AWS, etc.)
2. Set up IoT devices with sensors
3. Configure WiFi and API keys on devices
4. Test end-to-end data flow
5. Set up alerts and notifications
6. Add data export functionality

---

**You now have everything needed to connect real sensors!** The UI is ready, service is created, and backend structure is documented. Just implement the backend endpoints and connect your IoT devices.
