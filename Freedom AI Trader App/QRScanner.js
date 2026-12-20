
import React, { useState } from 'react';

import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';

import {
  CameraView,
  useCameraPermissions,
} from 'expo-camera';

export default function QRScanner({ onScan, onClose }) {
  const [permission, requestPermission] =
    useCameraPermissions();

  const [scanned, setScanned] = useState(false);

  if (!permission) {
    return (
      <View style={styles.center}>
        <Text style={styles.text}>
          Checking camera permission...
        </Text>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.center}>
        <Text style={styles.text}>
          Camera permission is required to scan QR codes.
        </Text>

        <TouchableOpacity
          style={styles.button}
          onPress={requestPermission}
        >
          <Text style={styles.buttonText}>
            ALLOW CAMERA
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.closeButton}
          onPress={onClose}
        >
          <Text style={styles.text}>CLOSE</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const handleBarcodeScanned = ({ data }) => {
    if (scanned || !data) return;

    setScanned(true);

    if (onScan) {
      onScan(data);
    }
  };

  return (
    <View style={styles.container}>
      <CameraView
        style={StyleSheet.absoluteFillObject}
        facing="back"
        barcodeScannerSettings={{
          barcodeTypes: ['qr'],
        }}
        onBarcodeScanned={
          scanned ? undefined : handleBarcodeScanned
        }
      />

      <View style={styles.overlay}>
        <Text style={styles.title}>
          SCAN RECEIVER QR
        </Text>

        <View style={styles.scanBox} />

        <Text style={styles.instruction}>
          Place the receiver QR code inside the square.
        </Text>

        <TouchableOpacity
          style={styles.button}
          onPress={() => setScanned(false)}
        >
          <Text style={styles.buttonText}>
            SCAN AGAIN
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.closeButton}
          onPress={onClose}
        >
          <Text style={styles.text}>CLOSE SCANNER</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },

  center: {
    flex: 1,
    backgroundColor: '#090909',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 25,
  },

  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },

  title: {
    color: '#D6AD55',
    fontSize: 22,
    fontWeight: 'bold',
    marginBottom: 35,
  },

  scanBox: {
    width: 250,
    height: 250,
    borderWidth: 3,
    borderColor: '#D6AD55',
    borderRadius: 15,
    backgroundColor: 'transparent',
  },

  instruction: {
    color: '#FFFFFF',
    textAlign: 'center',
    marginTop: 25,
    marginBottom: 25,
  },

  button: {
    backgroundColor: '#D6AD55',
    padding: 15,
    borderRadius: 9,
    minWidth: 180,
    alignItems: 'center',
  },

  buttonText: {
    color: '#111111',
    fontWeight: 'bold',
  },

  closeButton: {
    padding: 15,
    marginTop: 10,
  },

  text: {
    color: '#FFFFFF',
    textAlign: 'center',
  },
});
