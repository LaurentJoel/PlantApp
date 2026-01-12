import { request } from './api';

// Sensor data types
export interface SensorReading {
  id: string;
  sensorId: string;
  type: 'soil_moisture' | 'temperature' | 'humidity' | 'tank_level' | 'soil_ph' | 'light_intensity';
  value: number;
  unit: string;
  timestamp: string;
  status: 'normal' | 'warning' | 'critical';
  farmId: string;
}

export interface Sensor {
  id: string;
  name: string;
  type: string;
  unit: string;
  icon: string;
  color: string;
  farmId: string;
  isActive: boolean;
  lastReading?: SensorReading;
}

export interface SensorHistoryPoint {
  timestamp: string;
  value: number;
}

export interface SensorAlert {
  id: string;
  sensorId: string;
  type: 'low' | 'high' | 'critical';
  message: string;
  threshold: number;
  actualValue: number;
  timestamp: string;
}

/**
 * Get all sensors for a specific farm
 */
export const getFarmSensors = async (farmId: string): Promise<Sensor[]> => {
  try {
    return await request<Sensor[]>(`/sensors/farm/${farmId}`);
  } catch (error) {
    console.error('Error fetching farm sensors:', error);
    throw error;
  }
};

/**
 * Get latest readings for all sensors on a farm
 */
export const getLatestReadings = async (farmId: string): Promise<SensorReading[]> => {
  try {
    return await request<SensorReading[]>(`/sensors/farm/${farmId}/latest`);
  } catch (error) {
    console.error('Error fetching latest readings:', error);
    throw error;
  }
};

/**
 * Get historical data for a specific sensor
 * @param sensorId - The sensor ID
 * @param hours - Number of hours of history (default: 24)
 */
export const getSensorHistory = async (
  sensorId: string,
  hours: number = 24
): Promise<SensorHistoryPoint[]> => {
  try {
    const qs = `?hours=${encodeURIComponent(String(hours))}`;
    return await request<SensorHistoryPoint[]>(`/sensors/${sensorId}/history${qs}`);
  } catch (error) {
    console.error('Error fetching sensor history:', error);
    throw error;
  }
};

/**
 * Get active alerts for a farm
 */
export const getSensorAlerts = async (farmId: string): Promise<SensorAlert[]> => {
  try {
    return await request<SensorAlert[]>(`/sensors/farm/${farmId}/alerts`);
  } catch (error) {
    console.error('Error fetching sensor alerts:', error);
    throw error;
  }
};

/**
 * Calibrate a sensor
 */
export const calibrateSensor = async (
  sensorId: string,
  calibrationValue: number
): Promise<void> => {
  try {
    await request<void>(`/sensors/${sensorId}/calibrate`, {
      method: 'POST',
      body: JSON.stringify({ calibrationValue }),
    });
  } catch (error) {
    console.error('Error calibrating sensor:', error);
    throw error;
  }
};

/**
 * Update sensor alert thresholds
 */
export const updateSensorThresholds = async (
  sensorId: string,
  thresholds: {
    min?: number;
    max?: number;
    critical_min?: number;
    critical_max?: number;
  }
): Promise<void> => {
  try {
    await request<void>(`/sensors/${sensorId}/thresholds`, {
      method: 'PUT',
      body: JSON.stringify(thresholds),
    });
  } catch (error) {
    console.error('Error updating sensor thresholds:', error);
    throw error;
  }
};

/**
 * Format sensor data for display
 */
export const formatSensorValue = (value: number, type: string): string => {
  switch (type) {
    case 'soil_moisture':
    case 'humidity':
    case 'tank_level':
      return `${Math.round(value)}%`;
    case 'temperature':
      return `${value.toFixed(1)}°C`;
    case 'soil_ph':
      return `${value.toFixed(1)} pH`;
    case 'light_intensity':
      return `${Math.round(value)} lux`;
    default:
      return `${value}`;
  }
};

/**
 * Get sensor icon name based on type
 */
export const getSensorIcon = (type: string): string => {
  const iconMap: Record<string, string> = {
    soil_moisture: 'water-percent',
    temperature: 'thermometer',
    humidity: 'water',
    tank_level: 'water-outline',
    soil_ph: 'flask',
    light_intensity: 'white-balance-sunny',
  };
  return iconMap[type] || 'gauge';
};

/**
 * Get sensor color based on type
 */
export const getSensorColor = (type: string): string => {
  const colorMap: Record<string, string> = {
    soil_moisture: '#3B82F6',
    temperature: '#EF4444',
    humidity: '#06B6D4',
    tank_level: '#8B5CF6',
    soil_ph: '#10B981',
    light_intensity: '#F59E0B',
  };
  return colorMap[type] || '#6B7280';
};

/**
 * Determine sensor status based on value and thresholds
 */
export const getSensorStatus = (
  value: number,
  type: string
): 'normal' | 'warning' | 'critical' => {
  // Define optimal ranges for each sensor type
  const ranges: Record<string, { min: number; max: number; critical_min: number; critical_max: number }> = {
    soil_moisture: { min: 40, max: 80, critical_min: 20, critical_max: 90 },
    temperature: { min: 15, max: 35, critical_min: 5, critical_max: 45 },
    humidity: { min: 40, max: 80, critical_min: 20, critical_max: 95 },
    tank_level: { min: 30, max: 100, critical_min: 10, critical_max: 100 },
    soil_ph: { min: 6.0, max: 7.5, critical_min: 5.0, critical_max: 8.5 },
    light_intensity: { min: 2000, max: 50000, critical_min: 0, critical_max: 100000 },
  };

  const range = ranges[type];
  if (!range) return 'normal';

  // Critical ranges
  if (value < range.critical_min || value > range.critical_max) {
    return 'critical';
  }

  // Warning ranges
  if (value < range.min || value > range.max) {
    return 'warning';
  }

  return 'normal';
};
