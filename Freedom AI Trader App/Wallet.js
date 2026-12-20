
import React, { useState } from 'react';

import {
  Alert,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import {
  getWalletNetworks,
  getWalletNetwork,
} from './walletConfig';

export default function Wallet() {
  const [selectedNetwork, setSelectedNetwork] = useState('bnb');
  const [activeTab, setActiveTab] = useState('receive');

  const networks = getWalletNetworks();
  const currentNetwork = getWalletNetwork(selectedNetwork);

  const shareAddress = async () => {
    if (!currentNetwork) return;

    try {
      await Share.share({
        message:
          `${currentNetwork.name} Receiving Address:\n${currentNetwork.address}`,
      });
    } catch (error) {
      Alert.alert('Error', 'Address share nahi ho paya.');
    }
  };

  const openScanner = () => {
    Alert.alert(
      'QR Scanner',
      'QR Scanner component agali file mein connect hoga.'
    );
  };

  const sendCoins = () => {
    Alert.alert(
      'Wallet Security',
      'Transaction signing aur blockchain connection complete hone ke baad hi coins send honge.'
    );
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
    >
      <Text style={styles.heading}>FREEDOM WALLET</Text>

      <Text style={styles.subtitle}>
        Manage your blockchain addresses
      </Text>

      <View style={styles.networkContainer}>
        {networks.map((network) => (
          <TouchableOpacity
            key={network.id}
            style={[
              styles.networkButton,
              selectedNetwork === network.id &&
                styles.selectedNetwork,
            ]}
            onPress={() => setSelectedNetwork(network.id)}
          >
            <Text
              style={[
                styles.networkText,
                selectedNetwork === network.id &&
                  styles.selectedNetworkText,
              ]}
            >
              {network.symbol}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[
            styles.tab,
            activeTab === 'receive' && styles.activeTab,
          ]}
          onPress={() => setActiveTab('receive')}
        >
          <Text style={styles.tabText}>RECEIVE</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.tab,
            activeTab === 'send' && styles.activeTab,
          ]}
          onPress={() => setActiveTab('send')}
        >
          <Text style={styles.tabText}>SEND</Text>
        </TouchableOpacity>
      </View>

      {activeTab === 'receive' ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>
            RECEIVE {currentNetwork.symbol}
          </Text>

          <Text style={styles.networkName}>
            {currentNetwork.name}
          </Text>

          <Text style={styles.label}>
            Your receiving address
          </Text>

          <View style={styles.addressBox}>
            <Text selectable style={styles.address}>
              {currentNetwork.address}
            </Text>
          </View>

          <TouchableOpacity
            style={styles.primaryButton}
            onPress={shareAddress}
          >
            <Text style={styles.buttonText}>
              SHARE ADDRESS
            </Text>
          </TouchableOpacity>

          <Text style={styles.warning}>
            Send only on the correct blockchain network.
          </Text>
        </View>
      ) : (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>
            SEND COINS
          </Text>

          <Text style={styles.networkName}>
            Network: {currentNetwork.name}
          </Text>

          <TouchableOpacity
            style={styles.primaryButton}
            onPress={openScanner}
          >
            <Text style={styles.buttonText}>
              SCAN RECEIVER QR CODE
            </Text>
          </TouchableOpacity>

          <Text style={styles.warning}>
            QR scanner and transaction signing will be
            connected in the next development steps.
          </Text>

          <TouchableOpacity
            style={styles.disabledButton}
            onPress={sendCoins}
          >
            <Text style={styles.buttonText}>
              SEND COINS
            </Text>
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#090909',
  },

  content: {
    padding: 16,
    paddingBottom: 35,
  },

  heading: {
    color: '#D6AD55',
    fontSize: 25,
    fontWeight: 'bold',
    textAlign: 'center',
    marginTop: 15,
  },

  subtitle: {
    color: '#AAAAAA',
    textAlign: 'center',
    marginTop: 7,
    marginBottom: 25,
  },

  networkContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 22,
  },

  networkButton: {
    flex: 1,
    marginHorizontal: 4,
    paddingVertical: 14,
    borderRadius: 9,
    backgroundColor: '#202020',
    alignItems: 'center',
  },

  selectedNetwork: {
    backgroundColor: '#D6AD55',
  },

  networkText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },

  selectedNetworkText: {
    color: '#111111',
  },

  tabContainer: {
    flexDirection: 'row',
    marginBottom: 18,
    backgroundColor: '#1B1B1B',
    borderRadius: 9,
    padding: 4,
  },

  tab: {
    flex: 1,
    padding: 13,
    alignItems: 'center',
  },

  activeTab: {
    backgroundColor: '#D6AD55',
    borderRadius: 7,
  },

  tabText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },

  card: {
    backgroundColor: '#181818',
    padding: 18,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: '#393026',
  },

  cardTitle: {
    color: '#D6AD55',
    fontSize: 19,
    fontWeight: 'bold',
    marginBottom: 10,
  },

  networkName: {
    color: '#FFFFFF',
    fontSize: 15,
    marginBottom: 22,
  },

  label: {
    color: '#AAAAAA',
    marginBottom: 9,
  },

  addressBox: {
    backgroundColor: '#080808',
    borderRadius: 8,
    padding: 13,
    borderWidth: 1,
    borderColor: '#444444',
    marginBottom: 18,
  },

  address: {
    color: '#FFFFFF',
    fontSize: 13,
    lineHeight: 22,
  },

  primaryButton: {
    backgroundColor: '#D6AD55',
    padding: 15,
    borderRadius: 9,
    alignItems: 'center',
    marginTop: 8,
  },

  disabledButton: {
    backgroundColor: '#555555',
    padding: 15,
    borderRadius: 9,
    alignItems: 'center',
    marginTop: 15,
  },

  buttonText: {
    color: '#111111',
    fontWeight: 'bold',
  },

  warning: {
    color: '#AAAAAA',
    fontSize: 12,
    lineHeight: 19,
    marginTop: 18,
  },
});
