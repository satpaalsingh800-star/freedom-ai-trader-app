
import React, { useState } from 'react';

import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Share,
  Alert,
  Modal,
} from 'react-native';

import { WALLET_NETWORKS } from './walletConfig';
import QRScanner from './QRScanner';

export default function Wallet() {
  const networks = Object.values(WALLET_NETWORKS || {});

  const [network, setNetwork] = useState(
    WALLET_NETWORKS?.BNB || networks[0]
  );

  const [activeTab, setActiveTab] = useState('RECEIVE');
  const [receiverAddress, setReceiverAddress] = useState('');
  const [amount, setAmount] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);

  const selectedNetwork = network || networks[0];

  const getAddressValid = (address) => {
    const value = address.trim();

    if (!selectedNetwork) return false;

    if (selectedNetwork.id === 'BNB') {
      return /^0x[a-fA-F0-9]{40}$/.test(value);
    }

    if (selectedNetwork.id === 'SOLANA') {
      return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(value);
    }

    if (selectedNetwork.id === 'TRON') {
      return /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(value);
    }

    return false;
  };

  const handleQRScan = (result) => {
    const scannedValue =
      typeof result === 'string'
        ? result
        : result?.data || result?.value || '';

    if (scannedValue) {
      setReceiverAddress(scannedValue.trim());
      setScannerOpen(false);
      Alert.alert('QR Scanned', 'Address received. Please verify it.');
    } else {
      Alert.alert('Scan Error', 'QR code mein address nahi mila.');
    }
  };

  const handleShare = async () => {
    Alert.alert(
      'Wallet Not Created',
      'Receive address tabhi available hoga jab real wallet creation implement hoga.'
    );
  };

  const handleReview = () => {
    if (!receiverAddress.trim()) {
      Alert.alert('Missing Address', 'Receiver address enter karo.');
      return;
    }

    if (!getAddressValid(receiverAddress)) {
      Alert.alert(
        'Invalid Address',
        'Selected network ka valid address enter karo.'
      );
      return;
    }

    const numericAmount = Number(amount);

    if (!amount.trim() || !Number.isFinite(numericAmount) || numericAmount <= 0) {
      Alert.alert('Invalid Amount', 'Valid amount enter karo.');
      return;
    }

    Alert.alert(
      'Transaction Preview',
      `Network: ${selectedNetwork.name}\n\nReceiver: ${receiverAddress}\n\nAmount: ${amount} ${selectedNetwork.symbol}\n\nThis is only a preview. Real blockchain transfer is not available yet.`,
      [
        {
          text: 'OK',
          style: 'cancel',
        },
      ]
    );
  };

  if (!selectedNetwork) {
    return (
      <View style={styles.container}>
        <Text style={styles.heading}>Freedom Wallet</Text>
        <Text style={styles.warning}>
          Wallet network configuration not found.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.heading}>FREEDOM WALLET</Text>

        <Text style={styles.subtitle}>
          Multi-chain wallet interface
        </Text>

        <View style={styles.balanceCard}>
          <Text style={styles.smallText}>TOTAL WALLET BALANCE</Text>
          <Text style={styles.balance}>Not Available</Text>
          <Text style={styles.warning}>
            Real wallet balance integration pending
          </Text>
        </View>

        <Text style={styles.sectionTitle}>SELECT NETWORK</Text>

        <View style={styles.networkContainer}>
          {networks.map((item, index) => (
            <TouchableOpacity
              key={item.id || index}
              style={[
                styles.networkButton,
                selectedNetwork.id === item.id &&
                  styles.networkActive,
              ]}
              onPress={() => setNetwork(item)}
            >
              <Text style={styles.networkName}>
                {item.name}
              </Text>

              <Text style={styles.networkStandard}>
                {item.standard}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.tabs}>
          <TouchableOpacity
            style={[
              styles.tab,
              activeTab === 'RECEIVE' && styles.activeTab,
            ]}
            onPress={() => setActiveTab('RECEIVE')}
          >
            <Text style={styles.tabText}>RECEIVE</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.tab,
              activeTab === 'SEND' && styles.activeTab,
            ]}
            onPress={() => setActiveTab('SEND')}
          >
            <Text style={styles.tabText}>SEND</Text>
          </TouchableOpacity>
        </View>

        {activeTab === 'RECEIVE' ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>RECEIVE ASSETS</Text>

            <Text style={styles.label}>
              Selected Network
            </Text>

            <Text style={styles.value}>
              {selectedNetwork.name}
            </Text>

            <Text style={styles.warning}>
              Real receiving address is not available yet.
              Create/import wallet functionality is pending.
            </Text>

            <TouchableOpacity
              style={styles.primaryButton}
              onPress={handleShare}
            >
              <Text style={styles.buttonText}>
                SHARE ADDRESS
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>SEND ASSETS</Text>

            <Text style={styles.label}>
              Network
            </Text>

            <Text style={styles.value}>
              {selectedNetwork.name}
            </Text>

            <Text style={styles.label}>
              Receiver Address
            </Text>

            <TextInput
              style={styles.input}
              placeholder="Enter receiver address"
              placeholderTextColor="#888"
              value={receiverAddress}
              onChangeText={setReceiverAddress}
              autoCapitalize="none"
              autoCorrect={false}
            />

            <TouchableOpacity
              style={styles.scanButton}
              onPress={() => setScannerOpen(true)}
            >
              <Text style={styles.buttonText}>
                SCAN QR CODE
              </Text>
            </TouchableOpacity>

            <Text style={styles.label}>
              Amount ({selectedNetwork.symbol})
            </Text>

            <TextInput
              style={styles.input}
              placeholder="Enter amount"
              placeholderTextColor="#888"
              value={amount}
              onChangeText={setAmount}
              keyboardType="decimal-pad"
            />

            <TouchableOpacity
              style={styles.primaryButton}
              onPress={handleReview}
            >
              <Text style={styles.buttonText}>
                REVIEW TRANSACTION
              </Text>
            </TouchableOpacity>

            <Text style={styles.warning}>
              Demo only. No real transaction will be sent.
            </Text>
          </View>
        )}

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>
            TRANSACTION HISTORY
          </Text>

          <Text style={styles.emptyText}>
            No transaction history available.
          </Text>

          <Text style={styles.warning}>
            Blockchain history integration pending.
          </Text>
        </View>

        <View style={styles.notice}>
          <Text style={styles.noticeTitle}>
            SECURITY NOTICE
          </Text>

          <Text style={styles.noticeText}>
            Never share your seed phrase or private keys.
            Always verify the network and receiver address
            before sending funds.
          </Text>
        </View>
      </ScrollView>

      <Modal
        visible={scannerOpen}
        animationType="slide"
        onRequestClose={() => setScannerOpen(false)}
      >
        <View style={styles.scannerContainer}>
          <Text style={styles.scannerTitle}>
            SCAN RECEIVER QR
          </Text>

          {scannerOpen && (
            <QRScanner
              onScan={handleQRScan}
              onClose={() => setScannerOpen(false)}
            />
          )}

          <TouchableOpacity
            style={styles.closeButton}
            onPress={() => setScannerOpen(false)}
          >
            <Text style={styles.buttonText}>CLOSE SCANNER</Text>
          </TouchableOpacity>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#080808',
    padding: 16,
  },

  heading: {
    color: '#D4AF37',
    fontSize: 25,
    fontWeight: 'bold',
    textAlign: 'center',
    marginTop: 12,
  },

  subtitle: {
    color: '#aaa',
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 20,
  },

  balanceCard: {
    backgroundColor: '#171717',
    borderWidth: 1,
    borderColor: '#80651D',
    borderRadius: 14,
    padding: 20,
    marginBottom: 22,
    alignItems: 'center',
  },

  smallText: {
    color: '#aaa',
    fontSize: 12,
  },

  balance: {
    color: '#D4AF37',
    fontSize: 25,
    fontWeight: 'bold',
    marginTop: 10,
  },

  sectionTitle: {
    color: '#D4AF37',
    fontSize: 17,
    fontWeight: 'bold',
    marginBottom: 14,
  },

  networkContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 20,
  },

  networkButton: {
    flex: 1,
    minWidth: '30%',
    backgroundColor: '#1a1a1a',
    borderWidth: 1,
    borderColor: '#444',
    borderRadius: 10,
    padding: 12,
    alignItems: 'center',
  },

  networkActive: {
    borderColor: '#D4AF37',
    backgroundColor: '#302714',
  },

  networkName: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 13,
  },

  networkStandard: {
    color: '#aaa',
    fontSize: 10,
    marginTop: 5,
  },

  tabs: {
    flexDirection: 'row',
    backgroundColor: '#191919',
    borderRadius: 10,
    marginBottom: 18,
    padding: 4,
  },

  tab: {
    flex: 1,
    padding: 13,
    alignItems: 'center',
    borderRadius: 8,
  },

  activeTab: {
    backgroundColor: '#80651D',
  },

  tabText: {
    color: '#fff',
    fontWeight: 'bold',
  },

  card: {
    backgroundColor: '#171717',
    borderRadius: 13,
    padding: 17,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: '#333',
  },

  label: {
    color: '#aaa',
    marginTop: 12,
    marginBottom: 7,
    fontSize: 13,
  },

  value: {
    color: '#fff',
    fontSize: 15,
    marginBottom: 10,
  },

  input: {
    backgroundColor: '#090909',
    color: '#fff',
    borderWidth: 1,
    borderColor: '#555',
    borderRadius: 9,
    padding: 13,
    fontSize: 14,
  },

  primaryButton: {
    backgroundColor: '#80651D',
    padding: 15,
    borderRadius: 9,
    alignItems: 'center',
    marginTop: 18,
  },

  scanButton: {
    backgroundColor: '#292929',
    borderWidth: 1,
    borderColor: '#D4AF37',
    padding: 13,
    borderRadius: 9,
    alignItems: 'center',
    marginTop: 12,
  },

  buttonText: {
    color: '#fff',
    fontWeight: 'bold',
  },

  warning: {
    color: '#E2B84B',
    fontSize: 12,
    lineHeight: 19,
    marginTop: 12,
  },

  emptyText: {
    color: '#aaa',
    fontSize: 14,
  },

  notice: {
    backgroundColor: '#241d10',
    borderWidth: 1,
    borderColor: '#80651D',
    borderRadius: 10,
    padding: 15,
    marginBottom: 25,
  },

  noticeTitle: {
    color: '#D4AF37',
    fontWeight: 'bold',
    marginBottom: 8,
  },

  noticeText: {
    color: '#ddd',
    fontSize: 12,
    lineHeight: 19,
  },

  scannerContainer: {
    flex: 1,
    backgroundColor: '#080808',
    padding: 15,
  },

  scannerTitle: {
    color: '#D4AF37',
    fontSize: 20,
    fontWeight: 'bold',
    textAlign: 'center',
    marginVertical: 20,
  },

  closeButton: {
    backgroundColor: '#80651D',
    padding: 15,
    borderRadius: 9,
    alignItems: 'center',
    marginTop: 15,
  },
});
