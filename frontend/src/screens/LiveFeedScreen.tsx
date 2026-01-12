import React, { useState, useEffect, useCallback } from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, Alert, TextInput } from 'react-native';
import { Text, Button, Card, ActivityIndicator } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeContext';
import { WebView } from 'react-native-webview';
import AsyncStorage from '@react-native-async-storage/async-storage';

const CAMERA_URL_KEY = '@camera_url';

interface CameraConfig {
  url: string;
  name: string;
  isActive: boolean;
}

const LiveFeedScreen: React.FC = () => {
  const { colors } = useTheme();
  const [cameraUrl, setCameraUrl] = useState<string>('');
  const [savedCameras, setSavedCameras] = useState<CameraConfig[]>([]);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [showAddCamera, setShowAddCamera] = useState(false);
  const [newCameraUrl, setNewCameraUrl] = useState('');
  const [newCameraName, setNewCameraName] = useState('');
  const [selectedCamera, setSelectedCamera] = useState<CameraConfig | null>(null);

  // Load saved cameras on mount
  useEffect(() => {
    loadSavedCameras();
  }, []);

  const loadSavedCameras = async () => {
    try {
      const stored = await AsyncStorage.getItem(CAMERA_URL_KEY);
      if (stored) {
        const cameras = JSON.parse(stored);
        setSavedCameras(cameras);
        // Auto-select first camera if available
        if (cameras.length > 0) {
          setSelectedCamera(cameras[0]);
          setCameraUrl(cameras[0].url);
        }
      }
    } catch (error) {
      console.error('Error loading camera URLs:', error);
    }
  };

  const saveCameraConfig = async (camera: CameraConfig) => {
    try {
      const updatedCameras = [...savedCameras, camera];
      await AsyncStorage.setItem(CAMERA_URL_KEY, JSON.stringify(updatedCameras));
      setSavedCameras(updatedCameras);
      setShowAddCamera(false);
      setNewCameraUrl('');
      setNewCameraName('');
    } catch (error) {
      console.error('Error saving camera config:', error);
      Alert.alert('Error', 'Failed to save camera configuration');
    }
  };

  const removeCamera = async (cameraToRemove: CameraConfig) => {
    try {
      const updatedCameras = savedCameras.filter(cam => cam.url !== cameraToRemove.url);
      await AsyncStorage.setItem(CAMERA_URL_KEY, JSON.stringify(updatedCameras));
      setSavedCameras(updatedCameras);
      if (selectedCamera?.url === cameraToRemove.url) {
        setSelectedCamera(null);
        setCameraUrl('');
        setIsStreaming(false);
      }
    } catch (error) {
      console.error('Error removing camera:', error);
    }
  };

  const addNewCamera = () => {
    if (!newCameraUrl.trim()) {
      Alert.alert('Error', 'Please enter a valid camera URL');
      return;
    }
    if (!newCameraName.trim()) {
      Alert.alert('Error', 'Please enter a camera name');
      return;
    }

    const newCamera: CameraConfig = {
      url: newCameraUrl.trim(),
      name: newCameraName.trim(),
      isActive: true,
    };

    saveCameraConfig(newCamera);
  };

  const connectToCamera = (camera: CameraConfig) => {
    setIsConnecting(true);
    setSelectedCamera(camera);
    setCameraUrl(camera.url);
    setTimeout(() => {
      setIsConnecting(false);
      setIsStreaming(true);
    }, 1500);
  };

  const disconnectCamera = () => {
    setIsStreaming(false);
    setSelectedCamera(null);
    setCameraUrl('');
  };

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadSavedCameras();
    setTimeout(() => {
      setRefreshing(false);
    }, 1000);
  }, []);

  const renderCameraStream = () => {
    if (!isStreaming || !cameraUrl) return null;

    return (
      <Card style={[styles.streamCard, { backgroundColor: colors.surface }]}>
        <View style={styles.streamHeader}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.streamTitle, { color: colors.text }]}>
              {selectedCamera?.name || 'Live Feed'}
            </Text>
            <View style={styles.statusBadge}>
              <View style={styles.statusDot} />
              <Text style={styles.statusText}>LIVE</Text>
            </View>
          </View>
          <TouchableOpacity onPress={disconnectCamera} style={styles.disconnectButton}>
            <MaterialCommunityIcons name="close-circle" size={28} color={colors.error} />
          </TouchableOpacity>
        </View>

        <View style={[styles.videoContainer, { backgroundColor: '#000' }]}>
          <WebView
            source={{ uri: cameraUrl }}
            style={styles.webview}
            allowsInlineMediaPlayback
            mediaPlaybackRequiresUserAction={false}
            javaScriptEnabled
            domStorageEnabled
            onError={(syntheticEvent) => {
              const { nativeEvent } = syntheticEvent;
              console.warn('WebView error: ', nativeEvent);
              Alert.alert('Stream Error', 'Unable to connect to camera. Please check the URL and try again.');
            }}
          />
        </View>

        <View style={styles.streamControls}>
          <TouchableOpacity style={styles.controlButton}>
            <MaterialCommunityIcons name="camera" size={24} color={colors.primary} />
            <Text style={[styles.controlText, { color: colors.text }]}>Snapshot</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.controlButton}>
            <MaterialCommunityIcons name="record-circle" size={24} color={colors.error} />
            <Text style={[styles.controlText, { color: colors.text }]}>Record</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.controlButton}>
            <MaterialCommunityIcons name="fullscreen" size={24} color={colors.primary} />
            <Text style={[styles.controlText, { color: colors.text }]}>Fullscreen</Text>
          </TouchableOpacity>
        </View>
      </Card>
    );
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />
      }
    >
      {/* Info Card */}
      <Card style={[styles.infoCard, { backgroundColor: colors.infoLight }]}>
        <View style={styles.infoContent}>
          <MaterialCommunityIcons name="information" size={24} color={colors.info} />
          <Text style={[styles.infoText, { color: colors.info }]}>
            Connect your ESP32-CAM to monitor your farm in real-time
          </Text>
        </View>
      </Card>

      {/* Camera Stream */}
      {isConnecting && (
        <View style={[styles.loadingContainer, { backgroundColor: colors.surface }]}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.text }]}>Connecting to camera...</Text>
        </View>
      )}

      {renderCameraStream()}

      {/* Saved Cameras List */}
      {!isStreaming && (
        <>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Saved Cameras</Text>
            <TouchableOpacity onPress={() => setShowAddCamera(!showAddCamera)}>
              <MaterialCommunityIcons
                name={showAddCamera ? 'minus-circle' : 'plus-circle'}
                size={28}
                color={colors.primary}
              />
            </TouchableOpacity>
          </View>

          {/* Add Camera Form */}
          {showAddCamera && (
            <Card style={[styles.addCameraCard, { backgroundColor: colors.surface }]}>
              <Text style={[styles.cardTitle, { color: colors.text }]}>Add New Camera</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.surfaceVariant, color: colors.text, borderColor: colors.border }]}
                placeholder="Camera Name (e.g., Farm Gate, Tomato Field)"
                placeholderTextColor={colors.textSecondary}
                value={newCameraName}
                onChangeText={setNewCameraName}
              />
              <TextInput
                style={[styles.input, { backgroundColor: colors.surfaceVariant, color: colors.text, borderColor: colors.border }]}
                placeholder="Camera URL (e.g., http://192.168.1.100:81/stream)"
                placeholderTextColor={colors.textSecondary}
                value={newCameraUrl}
                onChangeText={setNewCameraUrl}
                autoCapitalize="none"
                keyboardType="url"
              />
              <View style={styles.buttonRow}>
                <Button
                  mode="outlined"
                  onPress={() => setShowAddCamera(false)}
                  style={[styles.button, { borderColor: colors.border }]}
                  textColor={colors.textSecondary}
                >
                  Cancel
                </Button>
                <Button
                  mode="contained"
                  onPress={addNewCamera}
                  style={[styles.button, { backgroundColor: colors.primary }]}
                >
                  Add Camera
                </Button>
              </View>
            </Card>
          )}

          {/* Camera List */}
          {savedCameras.length === 0 ? (
            <Card style={[styles.emptyCard, { backgroundColor: colors.surface }]}>
              <MaterialCommunityIcons name="camera-off" size={64} color={colors.textSecondary} />
              <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                No cameras configured
              </Text>
              <Text style={[styles.emptySubtext, { color: colors.textSecondary }]}>
                Add your ESP32-CAM to get started
              </Text>
            </Card>
          ) : (
            savedCameras.map((camera, index) => (
              <Card key={index} style={[styles.cameraCard, { backgroundColor: colors.surface }]}>
                <View style={styles.cameraCardContent}>
                  <MaterialCommunityIcons name="video" size={40} color={colors.primary} />
                  <View style={styles.cameraInfo}>
                    <Text style={[styles.cameraName, { color: colors.text }]}>{camera.name}</Text>
                    <Text style={[styles.cameraUrl, { color: colors.textSecondary }]} numberOfLines={1}>
                      {camera.url}
                    </Text>
                  </View>
                </View>
                <View style={styles.cameraActions}>
                  <TouchableOpacity
                    style={[styles.actionButton, { backgroundColor: colors.primary }]}
                    onPress={() => connectToCamera(camera)}
                  >
                    <MaterialCommunityIcons name="play" size={20} color="#fff" />
                    <Text style={styles.actionButtonText}>Connect</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.deleteButton, { backgroundColor: colors.errorLight }]}
                    onPress={() => removeCamera(camera)}
                  >
                    <MaterialCommunityIcons name="delete" size={20} color={colors.error} />
                  </TouchableOpacity>
                </View>
              </Card>
            ))
          )}
        </>
      )}

      {/* Setup Guide */}
      {!isStreaming && (
        <Card style={[styles.guideCard, { backgroundColor: colors.surface }]}>
          <Text style={[styles.guideTitle, { color: colors.text }]}>ESP32-CAM Setup Guide</Text>
          <View style={styles.guideSteps}>
            <View style={styles.guideStep}>
              <View style={[styles.stepNumber, { backgroundColor: colors.primary }]}>
                <Text style={styles.stepNumberText}>1</Text>
              </View>
              <Text style={[styles.stepText, { color: colors.text }]}>
                Flash your ESP32-CAM with streaming firmware
              </Text>
            </View>
            <View style={styles.guideStep}>
              <View style={[styles.stepNumber, { backgroundColor: colors.primary }]}>
                <Text style={styles.stepNumberText}>2</Text>
              </View>
              <Text style={[styles.stepText, { color: colors.text }]}>
                Connect ESP32-CAM to your WiFi network
              </Text>
            </View>
            <View style={styles.guideStep}>
              <View style={[styles.stepNumber, { backgroundColor: colors.primary }]}>
                <Text style={styles.stepNumberText}>3</Text>
              </View>
              <Text style={[styles.stepText, { color: colors.text }]}>
                Note the IP address displayed on serial monitor
              </Text>
            </View>
            <View style={styles.guideStep}>
              <View style={[styles.stepNumber, { backgroundColor: colors.primary }]}>
                <Text style={styles.stepNumberText}>4</Text>
              </View>
              <Text style={[styles.stepText, { color: colors.text }]}>
                Add camera using format: http://IP_ADDRESS:81/stream
              </Text>
            </View>
          </View>
        </Card>
      )}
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
  infoCard: {
    marginBottom: 16,
    borderRadius: 12,
    padding: 12,
  },
  infoContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  infoText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
  },
  loadingContainer: {
    padding: 40,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 16,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
  },
  streamCard: {
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 16,
    elevation: 4,
  },
  streamHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  streamTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#EF4444',
  },
  statusText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#EF4444',
  },
  disconnectButton: {
    padding: 4,
  },
  videoContainer: {
    height: 300,
    justifyContent: 'center',
    alignItems: 'center',
  },
  webview: {
    flex: 1,
    width: '100%',
  },
  streamControls: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  controlButton: {
    alignItems: 'center',
    gap: 4,
  },
  controlText: {
    fontSize: 12,
    marginTop: 4,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  addCameraCard: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
    fontSize: 16,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  button: {
    flex: 1,
  },
  emptyCard: {
    borderRadius: 12,
    padding: 40,
    alignItems: 'center',
    marginBottom: 16,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    marginTop: 4,
  },
  cameraCard: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  cameraCardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 12,
  },
  cameraInfo: {
    flex: 1,
  },
  cameraName: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  cameraUrl: {
    fontSize: 12,
  },
  cameraActions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    borderRadius: 8,
    gap: 8,
  },
  actionButtonText: {
    color: '#fff',
    fontWeight: '600',
  },
  deleteButton: {
    width: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  guideCard: {
    borderRadius: 12,
    padding: 20,
    marginTop: 8,
  },
  guideTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  guideSteps: {
    gap: 16,
  },
  guideStep: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  stepNumber: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumberText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
  stepText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
    paddingTop: 6,
  },
});

export default LiveFeedScreen;
