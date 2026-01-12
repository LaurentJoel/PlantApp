# Monitor Tab - Implementation Guide

## Overview

A new **Monitor** tab has been added to the YCD Farmer Guide app, combining two essential farm monitoring features:

1. **Live Feed** - ESP32-CAM video streaming
2. **Sensor Dashboard** - Real-time IoT sensor data visualization

## Navigation Structure

### Updated Tab Bar

The app now has 5 tabs in the bottom navigation:

- **Home** - Main dashboard
- **Monitor** ⭐ NEW - Farm monitoring (Sensors + Live Feed)
- **Experts** - Expert consultations
- **Marketplace** - E-commerce
- **Profile** - User profile

## Features

### 1. Monitor Screen (MonitorScreen.tsx)

The main container with tab switching between Sensors and Live Feed.

**Location:** `frontend/src/screens/MonitorScreen.tsx`

**Features:**

- Tabbed interface for switching between Sensors and Live Feed
- Clean header with title and description
- Responsive design matching app theme
- Icon-based navigation

### 2. Live Feed Screen (LiveFeedScreen.tsx)

Real-time video streaming from ESP32-CAM devices.

**Location:** `frontend/src/screens/LiveFeedScreen.tsx`

**Features:**

- **Multiple Camera Support:** Save and manage multiple ESP32-CAM devices
- **WebView Streaming:** Real-time video feed via WebView
- **Camera Management:**
  - Add new cameras with name and URL
  - Save camera configurations locally using AsyncStorage
  - Delete cameras
  - Quick connect/disconnect
- **Stream Controls:**
  - Snapshot capture
  - Video recording
  - Fullscreen mode
- **Setup Guide:** Step-by-step ESP32-CAM configuration instructions
- **Live Status Indicator:** Visual indicator when streaming is active

**ESP32-CAM Setup:**

1. Flash ESP32-CAM with streaming firmware
2. Connect to WiFi network
3. Note IP address from serial monitor
4. Add camera URL: `http://IP_ADDRESS:81/stream`

### 3. Sensor Dashboard Screen (SensorDashboardScreen.tsx)

IoT sensor data visualization with real-time updates.

**Location:** `frontend/src/screens/SensorDashboardScreen.tsx`

**Sensors Monitored:**

- **Soil Moisture** - Percentage with status indicator
- **Temperature** - Celsius with trend
- **Humidity** - Percentage
- **Tank Level** - Water tank percentage
- **Soil pH** - pH value
- **Light Intensity** - Lux measurement

**Features:**

- **Real-time Data:** Auto-refresh every 30 seconds
- **Visual Cards:** Color-coded sensor cards with icons
- **Status Indicators:** Normal/Warning/Critical status badges
- **Historical Charts:** 24-hour trend visualization using react-native-chart-kit
- **Recommendations:** AI-powered actionable insights
- **Overview Stats:** Quick summary of active sensors and warnings
- **Pull-to-Refresh:** Manual data refresh capability

**Chart Visualization:**

- Line chart showing 24-hour soil moisture trends
- Interactive data points
- Responsive design
- Theme-aware colors

## Files Created

```
frontend/src/screens/
├── MonitorScreen.tsx           # Main container with tabs
├── LiveFeedScreen.tsx          # ESP32-CAM video streaming
└── SensorDashboardScreen.tsx   # IoT sensor dashboard
```

## Files Modified

```
frontend/
├── package.json                # Added chart dependencies
└── src/
    └── navigation/
        ├── AppNavigator.tsx    # Added Monitor tab
        └── types.ts            # Added Monitor types
```

## Installation

### 1. Install New Dependencies

```bash
cd frontend
npm install
```

**New packages added:**

- `react-native-chart-kit@^6.12.0` - For sensor data charts
- `react-native-svg@^15.9.0` - Required by chart-kit

**Existing packages used:**

- `react-native-webview` - For ESP32-CAM streaming
- `@react-native-async-storage/async-storage` - For camera config storage

### 2. Run the App

```bash
npm start
```

## Integration Points

### Backend Integration (To Do)

Currently using mock data. To integrate with real sensors:

1. **Create Sensor Service** (`frontend/src/services/sensorService.ts`):

```typescript
export interface SensorReading {
  sensorId: string;
  type: string;
  value: number;
  unit: string;
  timestamp: Date;
  status: "normal" | "warning" | "critical";
}

export const getSensorData = async (
  farmId: string
): Promise<SensorReading[]> => {
  const response = await api.get(`/api/sensors/farm/${farmId}`);
  return response.data;
};

export const getSensorHistory = async (
  sensorId: string,
  hours: number = 24
): Promise<ChartDataPoint[]> => {
  const response = await api.get(`/api/sensors/${sensorId}/history`, {
    params: { hours },
  });
  return response.data;
};
```

2. **Backend Endpoints Needed:**

```
GET  /api/sensors/farm/:farmId          # Get all sensors for a farm
GET  /api/sensors/:sensorId/history     # Get historical data
POST /api/sensors/:sensorId/calibrate   # Calibrate sensor
GET  /api/cameras/farm/:farmId          # Get saved cameras
POST /api/cameras                        # Save camera config
```

3. **WebSocket Integration:**
   For real-time sensor updates, add to SocketContext:

```typescript
subscribe("SENSOR_UPDATE", (data) => {
  updateSensorData(data);
});
```

### ESP32-CAM Integration

**Recommended Firmware:**

- [ESP32-CAM-MB Arduino Sketch](https://github.com/easytarget/esp32-cam-webserver)
- Default stream endpoint: `http://IP:81/stream`

**Network Configuration:**

- ESP32-CAM and phone must be on same network
- Use static IP for reliable connections
- Port 81 is standard for ESP32-CAM streaming

## Design System

### Colors Used

- Primary: `#4CAF50` (Green)
- Error: `#EF4444` (Red)
- Warning: `#FFC107` (Amber)
- Info: `#2196F3` (Blue)
- Success: `#10B981` (Green)

All colors are theme-aware and work in both light and dark modes.

### Icons

Using Material Community Icons:

- Monitor: `monitor-dashboard`
- Sensors: `gauge`
- Live Feed: `video`
- Camera: `video`
- Temperature: `thermometer`
- Moisture: `water-percent`
- pH: `flask`
- Light: `white-balance-sunny`

## Testing Checklist

- [ ] Navigate to Monitor tab from bottom navigation
- [ ] Switch between Sensors and Live Feed tabs
- [ ] Add a new ESP32-CAM camera
- [ ] Connect to camera and view live stream
- [ ] Remove a saved camera
- [ ] Pull to refresh sensor data
- [ ] View 24-hour chart data
- [ ] Check status indicators (Normal/Warning/Critical)
- [ ] Test in dark mode
- [ ] Verify responsive layout on different screen sizes

## Future Enhancements

1. **Live Feed:**

   - Multiple camera views (grid layout)
   - Video recording to device storage
   - Motion detection alerts
   - Pan/tilt control for motorized cameras
   - Night vision toggle

2. **Sensor Dashboard:**

   - Custom alert thresholds
   - Historical data export (CSV)
   - Comparison between multiple sensors
   - Predictive analytics
   - Integration with weather data
   - Automated irrigation triggers

3. **General:**
   - Push notifications for critical alerts
   - Offline data caching
   - Multi-farm support with farm selector
   - Share sensor reports
   - Integration with smart farming devices (drip systems, etc.)

## Troubleshooting

### Live Feed Issues

**Problem:** Cannot connect to ESP32-CAM

- Ensure phone and ESP32-CAM are on same WiFi network
- Verify IP address is correct
- Check ESP32-CAM is powered on and streaming
- Try accessing stream in phone browser: `http://IP:81/stream`

**Problem:** Stream is laggy

- Reduce video quality in ESP32-CAM settings
- Check WiFi signal strength
- Close other apps to free memory

### Sensor Dashboard Issues

**Problem:** No sensor data showing

- Check backend API is running
- Verify farm has sensors configured
- Check network connection
- Try pull-to-refresh

**Problem:** Chart not displaying

- Ensure `react-native-svg` is properly installed
- Clear cache and rebuild app
- Check for console errors

## Support

For questions or issues:

1. Check the troubleshooting section above
2. Review ESP32-CAM setup guide in app
3. Verify all dependencies are installed
4. Check backend API connectivity

## Credits

- Chart visualization: `react-native-chart-kit`
- Video streaming: `react-native-webview`
- Icons: `@expo/vector-icons` (Material Community Icons)
