import React, { useState, useEffect, useCallback } from 'react';
import { View, StyleSheet, ScrollView, RefreshControl, Dimensions, Alert } from 'react-native';
import { Text, Card, ActivityIndicator } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LineChart } from 'react-native-chart-kit';
import { useTheme } from '../theme/ThemeContext';
import { useAuth } from '../hooks';
import {
  getLatestReadings,
  getSensorHistory,
  getSensorAlerts,
  formatSensorValue,
  getSensorIcon,
  getSensorColor,
  getSensorStatus,
  type SensorReading,
  type SensorAlert,
} from '../services/sensorService';

const { width } = Dimensions.get('window');

interface SensorData {
  id: string;
  type: string;
  value: number;
  unit: string;
  icon: string;
  color: string;
  timestamp: Date;
  status: 'normal' | 'warning' | 'critical';
}

interface ChartDataPoint {
  timestamp: string;
  value: number;
}

const SensorDashboardScreen: React.FC = () => {
  const { colors } = useTheme();
  const { user } = useAuth();
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sensorData, setSensorData] = useState<SensorData[]>([]);
  const [selectedSensorId, setSelectedSensorId] = useState<string | null>(null);
  const [chartData, setChartData] = useState<ChartDataPoint[]>([]);
  const [alerts, setAlerts] = useState<SensorAlert[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Get the current farm ID
  const farmId = user?.farms?.[0]?.id;

  // Fetch real sensor data from backend
  const fetchSensorData = useCallback(async () => {
    if (!farmId) {
      setError('No farm configured for this user');
      setLoading(false);
      return;
    }

    try {
      setError(null);
      setLoading(true);

      // Fetch latest sensor readings
      const readings = await getLatestReadings(farmId);
      
      // Transform API data to component format
      const transformedData: SensorData[] = readings.map((reading) => ({
        id: reading.sensorId,
        type: formatSensorType(reading.type),
        value: reading.value,
        unit: reading.unit,
        icon: getSensorIcon(reading.type),
        color: getSensorColor(reading.type),
        timestamp: new Date(reading.timestamp),
        status: reading.status,
      }));

      setSensorData(transformedData);

      // Fetch alerts
      const alertsData = await getSensorAlerts(farmId);
      setAlerts(alertsData);

      // Auto-select first sensor for chart
      if (transformedData.length > 0 && !selectedSensorId) {
        const firstSensorId = transformedData[0].id;
        setSelectedSensorId(firstSensorId);
        await fetchChartData(firstSensorId);
      } else if (selectedSensorId) {
        await fetchChartData(selectedSensorId);
      }
    } catch (error: any) {
      console.error('Error fetching sensor data:', error);
      setError(error.message || 'Failed to load sensor data');
      
      // Fallback to mock data if API fails
      loadMockData();
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [farmId, selectedSensorId]);

  // Fetch historical data for charts
  const fetchChartData = async (sensorId: string) => {
    try {
      const history = await getSensorHistory(sensorId, 24); // 24 hours
      
      const formattedData: ChartDataPoint[] = history.map((point) => ({
        timestamp: new Date(point.timestamp).toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
        }),
        value: point.value,
      }));

      setChartData(formattedData);
    } catch (error) {
      console.error('Error fetching chart data:', error);
    }
  };

  // Format sensor type for display
  const formatSensorType = (type: string): string => {
    return type
      .split('_')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  };

  // Fallback mock data (for development/demo)
  const loadMockData = () => {
    const mockData: SensorData[] = [
      {
        id: 'mock-1',
        type: 'Soil Moisture',
        value: 62,
        unit: '%',
        icon: 'water-percent',
        color: '#3B82F6',
        timestamp: new Date(),
        status: 'normal',
      },
      {
        id: 'mock-2',
        type: 'Temperature',
        value: 28,
        unit: '°C',
        icon: 'thermometer',
        color: '#EF4444',
        timestamp: new Date(),
        status: 'normal',
      },
      {
        id: 'mock-3',
        type: 'Humidity',
        value: 75,
        unit: '%',
        icon: 'water',
        color: '#06B6D4',
        timestamp: new Date(),
        status: 'normal',
      },
      {
        id: 'mock-4',
        type: 'Tank Level',
        value: 45,
        unit: '%',
        icon: 'water-outline',
        color: '#8B5CF6',
        timestamp: new Date(),
        status: 'warning',
      },
      {
        id: 'mock-5',
        type: 'Soil pH',
        value: 6.8,
        unit: 'pH',
        icon: 'flask',
        color: '#10B981',
        timestamp: new Date(),
        status: 'normal',
      },
      {
        id: 'mock-6',
        type: 'Light Intensity',
        value: 8500,
        unit: 'lux',
        icon: 'white-balance-sunny',
        color: '#F59E0B',
        timestamp: new Date(),
        status: 'normal',
      },
    ];

    setSensorData(mockData);

    // Generate mock historical data
    const mockHistory: ChartDataPoint[] = [];
    const now = new Date();
    for (let i = 23; i >= 0; i--) {
      const time = new Date(now.getTime() - i * 60 * 60 * 1000);
      mockHistory.push({
        timestamp: time.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
        value: Math.random() * 30 + 50, // Random values between 50-80
      });
    }
    setChartData(mockHistory);
  };

  useEffect(() => {
    fetchSensorData();
    
    // Set up auto-refresh every 30 seconds
    const interval = setInterval(() => {
      if (!refreshing) {
        fetchSensorData();
      }
    }, 30000);

    return () => clearInterval(interval);
  }, [fetchSensorData]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchSensorData();
  }, [fetchSensorData]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'normal':
        return colors.success;
      case 'warning':
        return colors.warning;
      case 'critical':
        return colors.error;
      default:
        return colors.textSecondary;
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'normal':
        return 'Normal';
      case 'warning':
        return 'Warning';
      case 'critical':
        return 'Critical';
      default:
        return 'Unknown';
    }
  };

  const renderSensorCard = (sensor: SensorData, index: number) => (
    <Card
      key={sensor.id}
      style={[
        styles.sensorCard,
        { backgroundColor: colors.surface, borderLeftColor: sensor.color, borderLeftWidth: 4 },
      ]}
      onPress={() => {
        setSelectedSensorId(sensor.id);
        fetchChartData(sensor.id);
      }}
    >
      <View style={styles.sensorHeader}>
        <View style={[styles.iconContainer, { backgroundColor: sensor.color + '20' }]}>
          <MaterialCommunityIcons name={sensor.icon as any} size={32} color={sensor.color} />
        </View>
        <View style={styles.sensorInfo}>
          <Text style={[styles.sensorType, { color: colors.textSecondary }]}>{sensor.type}</Text>
          <View style={styles.valueRow}>
            <Text style={[styles.sensorValue, { color: colors.text }]}>{sensor.value}</Text>
            <Text style={[styles.sensorUnit, { color: colors.textSecondary }]}>{sensor.unit}</Text>
          </View>
        </View>
        <View style={[styles.statusBadge, { backgroundColor: getStatusColor(sensor.status) + '20' }]}>
          <Text style={[styles.statusText, { color: getStatusColor(sensor.status) }]}>
            {getStatusText(sensor.status)}
          </Text>
        </View>
      </View>
      <View style={styles.timestampRow}>
        <MaterialCommunityIcons name="clock-outline" size={14} color={colors.textSecondary} />
        <Text style={[styles.timestamp, { color: colors.textSecondary }]}>
          Last updated: {sensor.timestamp.toLocaleTimeString()}
        </Text>
      </View>
    </Card>
  );

  const renderChart = () => {
    if (chartData.length === 0) return null;

    const chartConfig = {
      backgroundColor: colors.surface,
      backgroundGradientFrom: colors.surface,
      backgroundGradientTo: colors.surface,
      decimalPlaces: 0,
      color: (opacity = 1) => colors.primary + Math.round(opacity * 255).toString(16).padStart(2, '0'),
      labelColor: (opacity = 1) => colors.textSecondary + Math.round(opacity * 255).toString(16).padStart(2, '0'),
      style: {
        borderRadius: 16,
      },
      propsForDots: {
        r: '4',
        strokeWidth: '2',
        stroke: colors.primary,
      },
    };

    const selectedSensor = sensorData.find((s) => s.id === selectedSensorId);

    return (
      <Card style={[styles.chartCard, { backgroundColor: colors.surface }]}>
        <Text style={[styles.chartTitle, { color: colors.text }]}>
          24-Hour {selectedSensor?.type || 'Sensor'} Trend
        </Text>
        <LineChart
          data={{
            labels: chartData.filter((_, i) => i % 4 === 0).map((d) => d.timestamp),
            datasets: [
              {
                data: chartData.map((d) => d.value),
                color: (opacity = 1) => colors.primary + Math.round(opacity * 255).toString(16).padStart(2, '0'),
                strokeWidth: 2,
              },
            ],
          }}
          width={width - 48}
          height={220}
          chartConfig={chartConfig}
          bezier
          style={styles.chart}
          withInnerLines={true}
          withOuterLines={true}
          withVerticalLines={false}
          withHorizontalLines={true}
          withDots={true}
          withShadow={false}
          fromZero={false}
        />
        <Text style={[styles.chartFootnote, { color: colors.textSecondary }]}>
          Data refreshes every 30 seconds • Tap sensor card to view its chart
        </Text>
      </Card>
    );
  };

  if (loading && !refreshing) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.loadingText, { color: colors.text }]}>
          {error ? 'Loading demo data...' : 'Loading sensor data...'}
        </Text>
      </View>
    );
  }

  const warningCount = sensorData.filter((s) => s.status === 'warning').length;
  const criticalCount = sensorData.filter((s) => s.status === 'critical').length;

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />
      }
    >
      {/* Error Banner */}
      {error && (
        <Card style={[styles.errorCard, { backgroundColor: colors.warningLight }]}>
          <View style={styles.errorContent}>
            <MaterialCommunityIcons name="alert" size={24} color={colors.warning} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.errorTitle, { color: colors.warning }]}>Demo Mode</Text>
              <Text style={[styles.errorText, { color: colors.warning }]}>
                Showing sample data. Connect your backend API to see real sensor readings.
              </Text>
            </View>
          </View>
        </Card>
      )}

      {/* Overview Card */}
      <Card style={[styles.overviewCard, { backgroundColor: colors.primary }]}>
        <View style={styles.overviewContent}>
          <View>
            <Text style={styles.overviewTitle}>Farm IoT Sensors</Text>
            <Text style={styles.overviewSubtitle}>
              {criticalCount > 0 ? 'Critical alerts!' : warningCount > 0 ? 'Some warnings' : 'All systems operational'}
            </Text>
          </View>
          <View style={styles.overviewStats}>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{sensorData.length}</Text>
              <Text style={styles.statLabel}>Active</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{warningCount + criticalCount}</Text>
              <Text style={styles.statLabel}>Alerts</Text>
            </View>
          </View>
        </View>
      </Card>

      {/* Sensor Cards Grid */}
      <View style={styles.sensorGrid}>
        {sensorData.map((sensor, index) => renderSensorCard(sensor, index))}
      </View>

      {/* Chart */}
      {renderChart()}

      {/* Info Card */}
      <Card style={[styles.infoCard, { backgroundColor: colors.infoLight }]}>
        <View style={styles.infoContent}>
          <MaterialCommunityIcons name="information" size={24} color={colors.info} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.infoTitle, { color: colors.info }]}>Real-time Monitoring</Text>
            <Text style={[styles.infoText, { color: colors.info }]}>
              {error 
                ? 'Currently in demo mode. Configure your IoT devices to see live data.'
                : 'Sensor data is collected from your IoT devices and updated automatically every 30 seconds'}
            </Text>
          </View>
        </View>
      </Card>

      {/* Recommendations */}
      <Card style={[styles.recommendationsCard, { backgroundColor: colors.surface }]}>
        <View style={styles.recommendationHeader}>
          <MaterialCommunityIcons name="lightbulb" size={24} color={colors.warning} />
          <Text style={[styles.recommendationTitle, { color: colors.text }]}>Recommendations</Text>
        </View>
        <View style={styles.recommendationsList}>
          {alerts.slice(0, 3).map((alert, index) => (
            <View key={alert.id} style={styles.recommendationItem}>
              <View
                style={[
                  styles.recommendationDot,
                  {
                    backgroundColor:
                      alert.type === 'critical'
                        ? colors.error
                        : alert.type === 'high' || alert.type === 'low'
                        ? colors.warning
                        : colors.success,
                  },
                ]}
              />
              <Text style={[styles.recommendationText, { color: colors.text }]}>{alert.message}</Text>
            </View>
          ))}
          {alerts.length === 0 && (
            <>
              <View style={styles.recommendationItem}>
                <View style={[styles.recommendationDot, { backgroundColor: colors.success }]} />
                <Text style={[styles.recommendationText, { color: colors.text }]}>
                  All sensors operating within normal ranges
                </Text>
              </View>
              <View style={styles.recommendationItem}>
                <View style={[styles.recommendationDot, { backgroundColor: colors.info }]} />
                <Text style={[styles.recommendationText, { color: colors.text }]}>
                  Continue monitoring for optimal crop health
                </Text>
              </View>
            </>
          )}
        </View>
      </Card>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
  },
  errorCard: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  errorContent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  errorTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  errorText: {
    fontSize: 14,
    lineHeight: 20,
  },
  overviewCard: {
    borderRadius: 16,
    marginBottom: 16,
    overflow: 'hidden',
    elevation: 4,
  },
  overviewContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
  },
  overviewTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 4,
  },
  overviewSubtitle: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.9)',
  },
  overviewStats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
  },
  statLabel: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.9)',
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 40,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
  },
  sensorGrid: {
    gap: 12,
    marginBottom: 16,
  },
  sensorCard: {
    borderRadius: 12,
    padding: 16,
    elevation: 2,
  },
  sensorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 12,
  },
  iconContainer: {
    width: 60,
    height: 60,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sensorInfo: {
    flex: 1,
  },
  sensorType: {
    fontSize: 14,
    marginBottom: 4,
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  sensorValue: {
    fontSize: 28,
    fontWeight: 'bold',
  },
  sensorUnit: {
    fontSize: 16,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  timestampRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  timestamp: {
    fontSize: 12,
  },
  chartCard: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    elevation: 2,
  },
  chartTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  chart: {
    marginVertical: 8,
    borderRadius: 16,
  },
  chartFootnote: {
    fontSize: 12,
    textAlign: 'center',
    marginTop: 8,
  },
  infoCard: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  infoContent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  infoText: {
    fontSize: 14,
    lineHeight: 20,
  },
  recommendationsCard: {
    borderRadius: 12,
    padding: 16,
    elevation: 2,
  },
  recommendationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
  },
  recommendationTitle: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  recommendationsList: {
    gap: 12,
  },
  recommendationItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  recommendationDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginTop: 6,
  },
  recommendationText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
  },
});

export default SensorDashboardScreen;
