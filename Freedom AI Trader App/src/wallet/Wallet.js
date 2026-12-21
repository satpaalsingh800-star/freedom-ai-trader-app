
import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Share,
  Alert,
  Modal
} from 'react-native';

import { WALLET_NETWORKS } from './walletConfig';
import QRScanner from './QRScanner';

export default function Wallet() {
  const [network, setNetwork] = useState('BNB');
  const [tab, setTab] = useState('RECEIVE');
  const [receiverAddress, setReceiverAddress] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);

  const selectedNetwork = WALLET_NETWORKS[network];

  const validateAddress = (address, networkId) => {
    const value = address.trim();

    if (networkId === 'BNB') {
      return /^0x[a-fA-F0-9]{40}$/.test(value);
    }

    if (networkId === 'SOLANA') {
      return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(value);
    }

    if (networkId === 'TRON') {
      return /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(value);
    }

    return false;
  };

  const shareAddress = async () => {
    try {
      await Share.share({
        message:
          selectedNetwork.name +
          ' (' + selectedNetwork.standard + ')\n' +
          selectedNetwork.address
      });
    } catch (error) {
      Alert.alert('Error', 'Unable to share address.');
    }
  };

  const handleQRScan = (data) => {
    setScannerOpen(false);

    const address = String(data || '').trim();

    if (!validateAddress(address, network)) {
      Alert.alert(
        'Invalid Address',
        'Scanned QR address does not match the selected network.'
      );
      return;
    }

    setReceiverAddress(address);
    setTab('SEND');
  };

  const changeNetwork = (networkId) => {
    setNetwork(networkId);
    setReceiverAddress('');
  };

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>FREEDOM WALLET</Text>
      <Text style={styles.subtitle}>Multi-chain wallet interface</Text>

      <View style={styles.networkRow}>
        {Object.values(WALLET_NETWORKS).map((item) => (
          <TouchableOpacity
            key={item.id}
            style={[
              styles.networkButton,
              network === item.id && styles.activeNetwork
            ]}
            onPress={() => changeNetwork(item.id)}
          >
            <Text
              style={[
                styles.networkText,
                network === item.id && styles.activeText
              ]}
            >
              {item.symbol}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.tabRow}>
        <TouchableOpacity
          style={[styles.tab, tab === 'RECEIVE' && styles.activeTab]}
          onPress={() => setTab('RECEIVE')}
        >
          <Text style={styles.tabText}>RECEIVE</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tab, tab === 'SEND' && styles.activeTab]}
          onPress={() => setTab('SEND')}
        >
          <Text style={styles.tabText}>SEND</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.networkName}>{selectedNetwork.name}</Text>
        <Text style={styles.standard}>{selectedNetwork.standard}</Text>

        {tab === 'RECEIVE' ? (
          <View style={styles.card}>
            <Text style={styles.label}>YOUR RECEIVING ADDRESS</Text>

            <Text selectable style={styles.address}>
              {selectedNetwork.address}
            </Text>

            <TouchableOpacity
              style={styles.mainButton}
              onPress={shareAddress}
            >
              <Text style={styles.mainButtonText}>SHARE ADDRESS</Text>
            </TouchableOpacity>

            <Text style={styles.note}>
              Send only {selectedNetwork.symbol} or compatible tokens
              on the selected network to this address.
            </Text>
          </View>
        ) : (
          <View style={styles.card}>
            <Text style={styles.label}>RECIPIENT ADDRESS</Text>

            <Text style={styles.address}>
              {receiverAddress || 'No receiver address scanned'}
            </Text>

            <TouchableOpacity
              style={styles.mainButton}
              onPress={() => setScannerOpen(true)}
            >
              <Text style={styles.mainButtonText}>
                SCAN RECEIVER QR CODE
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.disabledButton}
              onPress={() =>
                Alert.alert(
                  'Transfer unavailable',
                  'Secure wallet signing and blockchain transaction support must be configured before sending coins.'
                )
              }
            >
              <Text style={styles.mainButtonText}>SEND COINS</Text>
            </TouchableOpacity>

            <Text style={styles.note}>
              QR address is checked for basic network format.
              No transaction will be sent from this screen.
            </Text>
          </View>
        )}
      </ScrollView>

      <Modal
        visible={scannerOpen}
        animationType="slide"
        onRequestClose={() => setScannerOpen(false)}
      >
        <QRScanner
          onScan={handleQRScan}
          onClose={() => setScannerOpen(false)}
        />
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#080808',
    paddingTop: 35
  },
  heading: {
    color: '#D4AF37',
    fontSize: 25,
    fontWeight: 'bold',
    textAlign: 'center'
  },
  subtitle: {
    color: '#999',
    textAlign: 'center',
    marginTop: 7
  },
  networkRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 25,
    paddingHorizontal: 10
  },
  networkButton: {
    paddingVertical: 12,
    paddingHorizontal: 23,
    borderWidth: 1,
    borderColor: '#555',
    borderRadius: 10
  },
  activeNetwork: {
    backgroundColor: '#D4AF37',
    borderColor: '#D4AF37'
  },
  networkText: {
    color: '#fff',
    fontWeight: 'bold'
  },
  activeText: {
    color: '#000'
  },
  tabRow: {
    flexDirection: 'row',
    margin: 20,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#222'
  },
  tab: {
    flex: 1,
    padding: 15,
    alignItems: 'center'
  },
  activeTab: {
    backgroundColor: '#8A6B19'
  },
  tabText: {
    color: '#fff',
    fontWeight: 'bold'
  },
  content: {
    padding: 20
  },
  networkName: {
    color: '#D4AF37',
    fontSize: 22,
    fontWeight: 'bold',
    textAlign: 'center'
  },
  standard: {
    color: '#aaa',
    textAlign: 'center',
    marginTop: 5,
    marginBottom: 20
  },
  card: {
    backgroundColor: '#191919',
    borderRadius: 15,
    padding: 20,
    borderWidth: 1,
    borderColor: '#444'
  },
  label: {
    color: '#D4AF37',
    fontSize: 13,
    fontWeight: 'bold',
    marginBottom: 15
  },
  address: {
    color: '#fff',
    fontSize: 14,
    lineHeight: 24,
    marginBottom: 20
  },
  mainButton: {
    backgroundColor: '#D4AF37',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 10
  },
  disabledButton: {
    backgroundColor: '#555',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 15
  },
  mainButtonText: {
    color: '#000',
    fontWeight: 'bold'
  },
  note: {
    color: '#999',
    fontSize: 12,
    lineHeight: 19,
    marginTop: 20
  }
});
