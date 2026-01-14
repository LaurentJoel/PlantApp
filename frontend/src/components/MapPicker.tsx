import React, { useState, useEffect, useRef } from 'react';
import { View, StyleSheet, Dimensions, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import { Button, Text, IconButton, TextInput } from 'react-native-paper';
import { WebView } from 'react-native-webview';
import { useTranslation } from 'react-i18next';
import * as Location from 'expo-location';
import { MaterialCommunityIcons } from '@expo/vector-icons';

// MapTiler API Key
const MAPTILER_API_KEY = '9lMTxlVC1EysZQBcOfdS';

type MapPickerProps = {
  latitude: number;
  longitude: number;
  onLocationSelect: (latitude: number, longitude: number) => void;
  style?: object;
};

export default function MapPicker({
  latitude,
  longitude,
  onLocationSelect,
  style
}: MapPickerProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [currentLat, setCurrentLat] = useState(latitude || 7.3697); // Default: Cameroon
  const [currentLng, setCurrentLng] = useState(longitude || 12.3547);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [gettingLocation, setGettingLocation] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const webViewRef = useRef<WebView>(null);

  const { t } = useTranslation();

  // Update state when props change
  useEffect(() => {
    if (latitude && longitude) {
      setCurrentLat(latitude);
      setCurrentLng(longitude);
    }
  }, [latitude, longitude]);

  // Get current location on mount
  useEffect(() => {
    getCurrentLocation();
  }, []);

  const getCurrentLocation = async () => {
    setGettingLocation(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setLocationError('Location permission required');
        return;
      }

      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });

      const newLat = location.coords.latitude;
      const newLng = location.coords.longitude;
      setCurrentLat(newLat);
      setCurrentLng(newLng);
      onLocationSelect(newLat, newLng);

      // Update map if webview is loaded
      if (webViewRef.current) {
        webViewRef.current.injectJavaScript(`
          if (typeof map !== 'undefined' && typeof marker !== 'undefined') {
            map.setView([${newLat}, ${newLng}], 13);
            marker.setLatLng([${newLat}, ${newLng}]);
          }
          true;
        `);
      }
    } catch (err) {
      console.error('Error getting location:', err);
      setLocationError('Could not get location');
    } finally {
      setGettingLocation(false);
    }
  };

  // Search for a landmark/city using OpenStreetMap Nominatim
  const searchLandmark = async () => {
    if (!searchQuery.trim()) {
      Alert.alert('Search', 'Please enter a city or landmark name');
      return;
    }

    setSearching(true);
    try {
      // Add "Cameroon" to search for better accuracy
      const query = searchQuery.toLowerCase().includes('cameroon')
        ? searchQuery
        : `${searchQuery}, Cameroon`;

      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=1`,
        {
          headers: {
            'User-Agent': 'PlantApp/1.0',
          },
        }
      );

      const results = await response.json();

      if (results && results.length > 0) {
        const { lat, lon, display_name } = results[0];
        const newLat = parseFloat(lat);
        const newLng = parseFloat(lon);

        setCurrentLat(newLat);
        setCurrentLng(newLng);
        onLocationSelect(newLat, newLng);

        // Update map
        if (webViewRef.current) {
          webViewRef.current.injectJavaScript(`
            if (typeof map !== 'undefined' && typeof marker !== 'undefined') {
              map.setView([${newLat}, ${newLng}], 13);
              marker.setLatLng([${newLat}, ${newLng}]);
            }
            true;
          `);
        }

        Alert.alert('✅ Found!', `Location set to:\n${display_name.split(',').slice(0, 3).join(', ')}`);
      } else {
        Alert.alert('❌ Not Found', 'Could not find that location. Try a different name or use the map.');
      }
    } catch (error) {
      console.error('Search error:', error);
      Alert.alert('Error', 'Search failed. Please try again or select on map.');
    } finally {
      setSearching(false);
    }
  };

  // Handle messages from WebView (map clicks)
  const handleWebViewMessage = (event: any) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data.type === 'locationSelected') {
        setCurrentLat(data.lat);
        setCurrentLng(data.lng);
        onLocationSelect(data.lat, data.lng);
      }
    } catch (e) {
      console.error('Error parsing WebView message:', e);
    }
  };

  // MapTiler HTML with Leaflet
  const mapHtml = `
<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body { width: 100%; height: 100%; }
    #map { width: 100%; height: 100%; }
    .leaflet-control-attribution { font-size: 8px; }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    var map = L.map('map').setView([${currentLat}, ${currentLng}], 13);
    
    L.tileLayer('https://api.maptiler.com/maps/openstreetmap/{z}/{x}/{y}.jpg?key=${MAPTILER_API_KEY}', {
      attribution: '© MapTiler © OpenStreetMap',
      maxZoom: 19
    }).addTo(map);
    
    var marker = L.marker([${currentLat}, ${currentLng}], { draggable: true }).addTo(map);
    
    // Handle marker drag
    marker.on('dragend', function(e) {
      var pos = marker.getLatLng();
      window.ReactNativeWebView.postMessage(JSON.stringify({
        type: 'locationSelected',
        lat: pos.lat,
        lng: pos.lng
      }));
    });
    
    // Handle map click
    map.on('click', function(e) {
      marker.setLatLng(e.latlng);
      window.ReactNativeWebView.postMessage(JSON.stringify({
        type: 'locationSelected',
        lat: e.latlng.lat,
        lng: e.latlng.lng
      }));
    });
  </script>
</body>
</html>
  `;

  return (
    <View style={[styles.container, style]}>
      {locationError && (
        <Text style={styles.errorText}>{locationError}</Text>
      )}

      {/* Header with title and help text */}
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>📍 {t('farmer.registration.location')}</Text>
          <Text style={styles.helpText}>Tap GPS button or tap on map to select</Text>
        </View>
        <View style={styles.headerButtons}>
          <TouchableOpacity
            style={[styles.gpsButton, gettingLocation && styles.gpsButtonLoading]}
            onPress={getCurrentLocation}
            disabled={gettingLocation}
          >
            {gettingLocation ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <>
                <MaterialCommunityIcons name="crosshairs-gps" size={22} color="#fff" />
                <Text style={styles.gpsButtonText}>GPS</Text>
              </>
            )}
          </TouchableOpacity>
          <IconButton
            icon={isExpanded ? 'chevron-up' : 'chevron-down'}
            onPress={() => setIsExpanded(!isExpanded)}
          />
        </View>
      </View>

      {/* Landmark Search Section */}
      <View style={styles.searchSection}>
        <Text style={styles.sectionLabel}>🔍 Search by City/Landmark:</Text>
        <View style={styles.searchRow}>
          <TextInput
            placeholder="e.g. Douala, Bamenda, Bafoussam..."
            value={searchQuery}
            onChangeText={setSearchQuery}
            style={styles.searchInput}
            mode="outlined"
            dense
            onSubmitEditing={searchLandmark}
          />
          <TouchableOpacity
            style={[styles.searchButton, searching && styles.searchButtonDisabled]}
            onPress={searchLandmark}
            disabled={searching}
          >
            {searching ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <MaterialCommunityIcons name="magnify" size={22} color="#fff" />
            )}
          </TouchableOpacity>
        </View>
      </View>

      {/* Map */}
      <View style={[
        styles.mapContainer,
        isExpanded ? styles.mapExpanded : styles.mapCollapsed
      ]}>
        <WebView
          ref={webViewRef}
          source={{ html: mapHtml }}
          style={styles.webView}
          onMessage={handleWebViewMessage}
          javaScriptEnabled={true}
          domStorageEnabled={true}
          scrollEnabled={false}
          bounces={false}
        />
      </View>

      {/* Coordinates display */}
      <View style={styles.coordinatesContainer}>
        <Text style={styles.coordinatesLabel}>📍 Selected Location:</Text>
        <Text style={styles.coordinates}>
          {currentLat.toFixed(4)}, {currentLng.toFixed(4)}
        </Text>
      </View>

      {/* Manual coordinate input */}
      <View style={styles.manualInputContainer}>
        <Text style={styles.manualInputLabel}>✏️ Or enter coordinates manually:</Text>
        <Text style={styles.coordinateHint}>Cameroon: Lat 1-13, Lng 8-17</Text>
        <View style={styles.inputRow}>
          <TextInput
            label="Lat"
            value={currentLat.toString()}
            onChangeText={(text) => {
              const val = parseFloat(text);
              if (!isNaN(val) && val >= -90 && val <= 90) {
                setCurrentLat(val);
                onLocationSelect(val, currentLng);
              }
            }}
            keyboardType="decimal-pad"
            style={styles.input}
            mode="outlined"
            dense
          />
          <TextInput
            label="Lng"
            value={currentLng.toString()}
            onChangeText={(text) => {
              const val = parseFloat(text);
              if (!isNaN(val) && val >= -180 && val <= 180) {
                setCurrentLng(val);
                onLocationSelect(currentLat, val);
              }
            }}
            keyboardType="decimal-pad"
            style={styles.input}
            mode="outlined"
            dense
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#fff',
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#f5f5f5',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  headerButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  helpText: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
  },
  gpsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#4CAF50',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
    gap: 6,
    minWidth: 80,
    justifyContent: 'center',
  },
  gpsButtonLoading: {
    backgroundColor: '#81C784',
  },
  gpsButtonText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 14,
  },
  searchSection: {
    padding: 12,
    backgroundColor: '#FFF8E1',
    borderBottomWidth: 1,
    borderBottomColor: '#FFE082',
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: '#F57C00',
    marginBottom: 8,
  },
  searchRow: {
    flexDirection: 'row',
    gap: 8,
  },
  searchInput: {
    flex: 1,
    backgroundColor: '#fff',
  },
  searchButton: {
    backgroundColor: '#FF9800',
    borderRadius: 8,
    width: 48,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchButtonDisabled: {
    backgroundColor: '#FFB74D',
  },
  mapContainer: {
    overflow: 'hidden',
  },
  webView: {
    flex: 1,
    backgroundColor: '#e0e0e0',
  },
  mapCollapsed: {
    height: 250,
  },
  mapExpanded: {
    height: Dimensions.get('window').height * 0.6,
  },
  coordinatesContainer: {
    padding: 12,
    backgroundColor: '#e8f5e9',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: '#C8E6C9',
  },
  coordinatesLabel: {
    fontSize: 14,
    color: '#2E7D32',
    fontWeight: '500',
  },
  coordinates: {
    fontSize: 14,
    color: '#1B5E20',
    fontFamily: 'monospace',
    fontWeight: '600',
  },
  manualInputContainer: {
    padding: 12,
    backgroundColor: '#f5f5f5',
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  manualInputLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: '#666',
    marginBottom: 4,
  },
  coordinateHint: {
    fontSize: 11,
    color: '#999',
    marginBottom: 8,
    fontStyle: 'italic',
  },
  inputRow: {
    flexDirection: 'row',
    gap: 8,
  },
  input: {
    flex: 1,
    backgroundColor: '#fff',
  },
  errorText: {
    color: '#C62828',
    padding: 10,
    textAlign: 'center',
    backgroundColor: '#FFEBEE',
    fontSize: 13,
  },
});
