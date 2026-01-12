import React, { useState, useEffect, useCallback } from 'react';
import { View, StyleSheet, ScrollView, RefreshControl, Dimensions } from 'react-native';
import { Text, Card, ActivityIndicator } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LineChart } from 'react-native-chart-kit';
import { useTheme } from '../theme/ThemeContext';

const { width } = Dimensions.get('window');

interface SensorData {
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
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sensorData, setSensorData] = useState<SensorData[]>([]);
  const [selectedSensor, setSelectedSensor] = useState<string | null>(null);
  const [chartData, setChartData] = useState<ChartDataPoint[]>([]);

  // Simulated sensor data - in production, this would come from your backend/IoT service
  const fetchSensorData = useCallback(async () => {
    try {
      setLoading(true);
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 1000));

      const mockData: SensorData[] = [
        {
          type: 'Soil Moisture',
          value: 62,
          unit: '%',
          icon: 'water-percent',
          color: '#3B82F6',
          timestamp: new Date(),
          status: 'normal',
        },
        {
          type: 'Temperature',
          value: 28,
          unit: '°C',
          icon: 'thermometer',
          color: '#EF4444',
          timestamp: new Date(),
          status: 'normal',
        },
        {
          type: 'Humidity',
          value: 75,
          unit: '%',
          icon: 'water',
          color: '#06B6D4',
          timestamp: new Date(),
          status: 'normal',
        },
        {
          type: 'Tank Level',
          value: 45,
          unit: '%',
          icon: 'water-outline',
          color: '#8B5CF6',
          timestamp: new Date(),
          status: 'warning',
        },
        {
          type: 'Soil pH',
          value: 6.8,
          unit: 'pH',
          icon: 'flask',
          color: '#10B981',
          timestamp: new Date(),
          status: 'normal',
        },
        {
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

      // Generate mock historical data for charts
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
    } catch (error) {
      console.error('Error fetching sensor data:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchSensorData();
    // Set up polling for real-time updates
    const interval = setInterval(fetchSensorData, 30000); // Update every 30 seconds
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
      key={index}
      style={[
        styles.sensorCard,
        { backgroundColor: colors.surface, borderLeftColor: sensor.color, borderLeftWidth: 4 },
      ]}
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

    return (
      <Card style={[styles.chartCard, { backgroundColor: colors.surface }]}>
        <Text style={[styles.chartTitle, { color: colors.text }]}>24-Hour Soil Moisture Trend</Text>
        <LineChart
          data={{
            labels: chartData.filter((_, i) => i % 4 === 0).map(d => d.timestamp),
            datasets: [
              {
                data: chartData.map(d => d.value),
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
          Data refreshes every 30 seconds
        </Text>
      </Card>
    );
  };

  if (loading && !refreshing) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.loadingText, { color: colors.text }]}>Loading sensor data...</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />
      }
    >
      {/* Overview Card */}
      <Card style={[styles.overviewCard, { backgroundColor: colors.primary }]}>
        <View style={styles.overviewContent}>
          <View>
            <Text style={styles.overviewTitle}>Farm IoT Sensors</Text>
            <Text style={styles.overviewSubtitle}>All systems operational</Text>
          </View>
          <View style={styles.overviewStats}>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{sensorData.length}</Text>
              <Text style={styles.statLabel}>Active</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statValue}>
                {sensorData.filter(s => s.status === 'warning').length}
              </Text>
              <Text style={styles.statLabel}>Warnings</Text>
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
              Sensor data is collected from your IoT devices and updated automatically every 30 seconds
            </Text>
          </View>
        </View>
      </Card>

      {/* Recommendations */}
      <Card style={[styles.recommendationsCard, { backgroundColor: colors.surface }]}>
        <View style={styles.recommendationHeader}>
          <MaterialCommunityIcons name="lightbulb" size={24} color={colors.warning} />
          <Text style={[styles.recommendationTitle, { color: colors.text }]}>
            Recommendations
          </Text>
        </View>
        <View style={styles.recommendationsList}>
          <View style={styles.recommendationItem}>
            <View style={[styles.recommendationDot, { backgroundColor: colors.warning }]} />
            <Text style={[styles.recommendationText, { color: colors.text }]}>
              Tank level is low (45%). Consider refilling soon.
            </Text>
          </View>
          <View style={styles.recommendationItem}>
            <View style={[styles.recommendationDot, { backgroundColor: colors.success }]} />
            <Text style={[styles.recommendationText, { color: colors.text }]}>
              Soil moisture is optimal for current crops
            </Text>
          </View>
          <View style={styles.recommendationItem}>
            <View style={[styles.recommendationDot, { backgroundColor: colors.info }]} />
            <Text style={[styles.recommendationText, { color: colors.text }]}>
              Temperature and humidity are within ideal range
            </Text>
          </View>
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
