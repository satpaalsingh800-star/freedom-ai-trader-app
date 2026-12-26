
import React, { useEffect, useState } from 'react';
import { JsonRpcProvider, formatEther } from 'ethers';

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
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import QRScanner from './QRScanner';
import {
  hasWallet,
  getWalletAddress,
  createWallet,
  unlockWallet,
  exportEncryptedWalletBackup,
  importWalletBackup,
} from './walletCore';

export default function Wallet() {
  const [walletExists, setWalletExists] = useState(false);
  const [walletAddress, setWalletAddress] = useState('');
  const [walletSigner, setWalletSigner] = useState(null);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [walletBusy, setWalletBusy] = useState(false);
  const [backupBusy, setBackupBusy] = useState(false);
  const [bnbBalance, setBnbBalance] = useState(null);
  const [bnbBalanceLoading, setBnbBalanceLoading] = useState(false);
  const [bnbBalanceError, setBnbBalanceError] = useState('');
  const [balanceRefreshKey, setBalanceRefreshKey] = useState(0);

  useEffect(() => {
    let mounted = true;

    (async () => {
      try {
        const exists = await hasWallet();
        const address = exists ? await getWalletAddress() : '';

        if (mounted) {
          setWalletExists(exists);
          setWalletAddress(address || '');
        }
      } catch (error) {
        if (mounted) {
          Alert.alert('Wallet Error', error?.message || 'Wallet data could not be loaded.');
        }
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  const networks = Object.values(WALLET_NETWORKS || {});

  const [network, setNetwork] = useState(
    WALLET_NETWORKS?.BNB || networks[0]
  );

  const [activeTab, setActiveTab] = useState('RECEIVE');
  const [receiverAddress, setReceiverAddress] = useState('');
  const [amount, setAmount] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);

  const selectedNetwork = network || networks[0];

  useEffect(() => {
    let active = true;

    if (selectedNetwork?.id !== 'BNB' || !walletAddress) {
      setBnbBalance(null);
      setBnbBalanceError('');
      setBnbBalanceLoading(false);
      return () => { active = false; };
    }

    setBnbBalanceLoading(true);
    setBnbBalanceError('');

    const provider = new JsonRpcProvider(
      'https://bsc-dataseed.binance.org',
      56
    );

    provider.getBalance(walletAddress)
      .then((wei) => {
        if (active) {
          setBnbBalance(Number(formatEther(wei)).toFixed(6));
        }
      })
      .catch((error) => {
        if (active) {
          setBnbBalance(null);
          setBnbBalanceError(error?.message || 'BNB balance fetch failed.');
        }
      })
      .finally(() => {
        if (active) setBnbBalanceLoading(false);
      });

    return () => {
      active = false;
      provider.destroy();
    };
  }, [walletAddress, selectedNetwork?.id, balanceRefreshKey]);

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

  const handleCreateWallet = async () => {
    if (selectedNetwork?.id !== 'BNB') {
      Alert.alert('BNB Wallet', 'Abhi sirf BNB wallet creation available hai.');
      return;
    }

    if (password.length < 12) {
      Alert.alert('Weak Password', 'Password kam se kam 12 characters ka hona chahiye.');
      return;
    }

    if (password !== confirmPassword) {
      Alert.alert('Password Mismatch', 'Dono passwords match nahi karte.');
      return;
    }

    setWalletBusy(true);
    try {
      const created = await createWallet(password);
      const signer = await unlockWallet(password);

      setWalletAddress(created.address);
      setWalletExists(true);
      setWalletSigner(signer);
      setPassword('');
      setConfirmPassword('');

      Alert.alert('Wallet Created', 'Aapka BNB wallet create aur unlock ho gaya. Encrypted backup zaroor save karein.');
    } catch (error) {
      Alert.alert('Wallet Creation Failed', error?.message || 'Wallet create nahi ho saka.');
    } finally {
      setWalletBusy(false);
    }
  };

  const handleImportWalletBackup = async () => {
    if (selectedNetwork?.id !== 'BNB') {
      Alert.alert('BNB Wallet', 'Backup restore abhi sirf BNB ke liye hai.');
      return;
    }

    if (walletExists) {
      Alert.alert('Wallet Already Exists', 'Pehle existing wallet ka backup rakhein. Restore usse overwrite nahi karega.');
      return;
    }

    if (password.length < 12) {
      Alert.alert('Password Required', 'Backup ka password kam se kam 12 characters ka hona chahiye.');
      return;
    }

    setWalletBusy(true);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/json',
        copyToCacheDirectory: true,
        multiple: false,
      });

      if (result.canceled || !result.assets?.length) return;

      const backupFile = new File(result.assets[0].uri);
      const backupText = await backupFile.text();

      const restored = await importWalletBackup(backupText, password);
      const signer = await unlockWallet(password);

      setWalletAddress(restored.address);
      setWalletExists(true);
      setWalletSigner(signer);
      setPassword('');
      setConfirmPassword('');

      Alert.alert('Wallet Restored', 'Encrypted BNB backup verify aur restore ho gaya.');
    } catch (error) {
      Alert.alert('Restore Failed', error?.message || 'Backup restore nahi ho saka.');
    } finally {
      setWalletBusy(false);
    }
  };

  const handleUnlockWallet = async () => {
    if (selectedNetwork?.id !== 'BNB') {
      Alert.alert('BNB Wallet', 'Abhi sirf BNB wallet unlock available hai.');
      return;
    }

    setWalletBusy(true);
    try {
      const signer = await unlockWallet(password);
      setWalletSigner(signer);
      setPassword('');
      Alert.alert('Wallet Unlocked', 'Wallet successfully unlock ho gaya.');
    } catch (error) {
      Alert.alert('Unlock Failed', error?.message || 'Password ya wallet data check karein.');
    } finally {
      setWalletBusy(false);
    }
  };

  const handleLockWallet = () => {
    setWalletSigner(null);
    setPassword('');
    setConfirmPassword('');
    Alert.alert('Wallet Locked', 'Wallet lock kar diya gaya.');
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

  const handleBluetoothTransfer = async () => {
    if (!walletSigner || !walletAddress) {
      Alert.alert('Wallet Locked', 'Pehle BNB wallet unlock karein.');
      return;
    }

    setBackupBusy(true);

    try {
      const backupText = await exportEncryptedWalletBackup();
      const backupData = JSON.parse(backupText);

      if (
        backupData?.format !== 'FREEDOM_BNB_ENCRYPTED_BACKUP' ||
        backupData?.version !== 1 ||
        !backupData?.backup?.ciphertext
      ) {
        throw new Error('Encrypted wallet backup validation failed.');
      }

      const backupFile = new File(
        Paths.cache,
        `freedom-bnb-wallet-backup-${Date.now()}.json`
      );

      backupFile.write(backupText);

      if (!backupFile.exists || backupFile.size <= 0) {
        throw new Error('Backup file create nahi ho payi.');
      }

      const available = await Sharing.isAvailableAsync();

      if (!available) {
        throw new Error('Android file sharing available nahi hai.');
      }

      await Sharing.shareAsync(backupFile.uri, {
        mimeType: 'application/json',
        dialogTitle: 'Share Encrypted Freedom Wallet Backup',
      });
    } catch (error) {
      Alert.alert(
        'Bluetooth Transfer Failed',
        error?.message || 'Encrypted backup share nahi ho saka.'
      );
    } finally {
      setBackupBusy(false);
    }
  };

  const handleShare = async () => {
    if (!walletSigner || !walletAddress) {
      Alert.alert('Wallet Locked', 'Address share karne se pehle BNB wallet unlock karein.');
      return;
    }

    try {
      await Share.share({ message: walletAddress });
    } catch (error) {
      Alert.alert('Share Failed', error?.message || 'Address share nahi ho saka.');
    }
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
          <Text style={styles.smallText}>BNB SMART CHAIN BALANCE</Text>
          <Text style={styles.balance}>
            {selectedNetwork?.id !== 'BNB'
              ? 'BNB only'
              : bnbBalanceLoading
                ? 'Loading...'
                : bnbBalance !== null
                  ? bnbBalance + ' BNB'
                  : bnbBalanceError
                    ? 'Unable to fetch'
                    : '—'}
          </Text>
          <Text style={styles.warning}>
            {selectedNetwork?.id !== 'BNB'
              ? 'Live balance currently available for BNB only.'
              : bnbBalanceError
                ? 'Network/RPC error. Balance could not be verified.'
                : 'Live BNB Smart Chain balance'}
          </Text>
          <TouchableOpacity
            style={styles.scanButton}
            disabled={!walletAddress || selectedNetwork?.id !== 'BNB' || bnbBalanceLoading}
            onPress={() => setBalanceRefreshKey((value) => value + 1)}
          >
            <Text style={styles.buttonText}>
              {bnbBalanceLoading ? 'FETCHING...' : 'REFRESH BNB BALANCE'}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>BNB WALLET SECURITY</Text>

          {selectedNetwork?.id !== 'BNB' ? (
            <Text style={styles.warning}>
              Abhi real wallet sirf BNB Smart Chain ke liye available hai.
              Solana aur TRON support pending hai.
            </Text>
          ) : walletSigner ? (
            <>
              <Text style={styles.label}>Wallet Status</Text>
              <Text style={styles.value}>BNB wallet unlocked</Text>
              <TouchableOpacity
                style={styles.scanButton}
                onPress={handleLockWallet}
              >
                <Text style={styles.buttonText}>LOCK WALLET</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <Text style={styles.label}>
                {walletExists ? 'Unlock Your Wallet' : 'Create Your Wallet'}
              </Text>

              <TextInput
                style={styles.input}
                placeholder="Password (minimum 12 characters)"
                placeholderTextColor="#888"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
              />

              {!walletExists && (
                <TextInput
                  style={styles.input}
                  placeholder="Confirm password"
                  placeholderTextColor="#888"
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  secureTextEntry
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              )}

              <TouchableOpacity
                style={styles.primaryButton}
                disabled={walletBusy}
                onPress={walletExists ? handleUnlockWallet : handleCreateWallet}
              >
                <Text style={styles.buttonText}>
                  {walletBusy
                    ? 'PLEASE WAIT...'
                    : walletExists
                      ? 'UNLOCK WALLET'
                      : 'CREATE BNB WALLET'}
                </Text>
              </TouchableOpacity>

              {!walletExists && (
                <TouchableOpacity
                  style={styles.scanButton}
                  disabled={walletBusy}
                  onPress={handleImportWalletBackup}
                >
                  <Text style={styles.buttonText}>
                    {walletBusy ? 'PLEASE WAIT...' : 'IMPORT / RESTORE BACKUP'}
                  </Text>
                </TouchableOpacity>
              )}

              <Text style={styles.warning}>
                Password minimum 12 characters hona chahiye.
                Password aur encrypted backup dono sambhal kar rakhein.
                Password bhoolne par backup aur password ke bina wallet
                recover nahi ho sakta.
              </Text>
            </>
          )}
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
              onPress={() => { setWalletSigner(null); setPassword(''); setConfirmPassword(''); setNetwork(item); }}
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

            {selectedNetwork.id === 'BNB' && walletSigner ? (
              <Text selectable style={styles.value}>
                {walletAddress}
              </Text>
            ) : (
              <Text style={styles.warning}>
                {selectedNetwork.id === 'BNB'
                  ? 'BNB address dekhne ke liye wallet create ya unlock karein.'
                  : 'Is network ka real wallet support abhi pending hai.'}
              </Text>
            )}

            <TouchableOpacity
              style={styles.primaryButton}
              disabled={!walletSigner || selectedNetwork.id !== 'BNB'}
              onPress={handleShare}
            >
              <Text style={styles.buttonText}>SHARE ADDRESS</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.scanButton}
              disabled={!walletSigner || backupBusy || selectedNetwork.id !== 'BNB'}
              onPress={handleBluetoothTransfer}
            >
              <Text style={styles.buttonText}>
                {backupBusy ? 'PREPARING BACKUP...' : 'BLUETOOTH TRANSFER'}
              </Text>
            </TouchableOpacity>

            <Text style={styles.warning}>
              Transfer sirf password-encrypted wallet backup ka hoga.
              Restore karne ke liye wahi backup file aur uska password
              dono zaroori hain.
            </Text>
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

            <TouchableOpacity
              style={styles.scanButton}
              disabled={!walletSigner || backupBusy || selectedNetwork.id !== 'BNB'}
              onPress={handleBluetoothTransfer}
            >
              <Text style={styles.buttonText}>
                {backupBusy ? 'PREPARING BACKUP...' : 'BLUETOOTH BACKUP TRANSFER'}
              </Text>
            </TouchableOpacity>

            <Text style={styles.warning}>
              This shares only your password-encrypted wallet backup.
              It does not send coins. Actual blockchain sending is not enabled yet.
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
