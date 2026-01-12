import React, { useState } from 'react';
import { View, StyleSheet, TouchableOpacity, Dimensions } from 'react-native';
import { Text } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';
import LiveFeedScreen from '@/screens/LiveFeedScreen';
import SensorDashboardScreen from '@/screens/SensorDashboardScreen';

const { width } = Dimensions.get('window');

type TabType = 'live' | 'sensors';

const MonitorScreen: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabType>('sensors');
  const { colors } = useTheme();

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.surface }]}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Farm Monitor</Text>
        <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>
          Real-time monitoring & surveillance
        </Text>
      </View>

      {/* Tab Navigation */}
      <View style={[styles.tabContainer, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <TouchableOpacity
          style={[
            styles.tab,
            activeTab === 'sensors' && { borderBottomColor: colors.primary, borderBottomWidth: 3 }
          ]}
          onPress={() => setActiveTab('sensors')}
          accessibilityLabel="Sensor Dashboard"
          accessibilityRole="button"
        >
          <MaterialCommunityIcons
            name="gauge"
            size={24}
            color={activeTab === 'sensors' ? colors.primary : colors.textSecondary}
          />
          <Text
            style={[
              styles.tabText,
              { color: activeTab === 'sensors' ? colors.primary : colors.textSecondary }
            ]}
          >
            Sensors
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.tab,
            activeTab === 'live' && { borderBottomColor: colors.primary, borderBottomWidth: 3 }
          ]}
          onPress={() => setActiveTab('live')}
          accessibilityLabel="Live Video Feed"
          accessibilityRole="button"
        >
          <MaterialCommunityIcons
            name="video"
            size={24}
            color={activeTab === 'live' ? colors.primary : colors.textSecondary}
          />
          <Text
            style={[
              styles.tabText,
              { color: activeTab === 'live' ? colors.primary : colors.textSecondary }
            ]}
          >
            Live Feed
          </Text>
        </TouchableOpacity>
      </View>

      {/* Content */}
      <View style={styles.content}>
        {activeTab === 'sensors' ? <SensorDashboardScreen /> : <LiveFeedScreen />}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    padding: 20,
    paddingTop: 48,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 14,
  },
  tabContainer: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    gap: 8,
  },
  tabText: {
    fontSize: 16,
    fontWeight: '600',
  },
  content: {
    flex: 1,
  },
});

export default MonitorScreen;
