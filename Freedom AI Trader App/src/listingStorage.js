
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getNewListings } from './newListings';

const STORAGE_KEY = '@freedom_ai_binance_listing_baseline_v1';

export async function checkAndSaveNewListings() {
  try {
    const savedData = await AsyncStorage.getItem(STORAGE_KEY);

    let previousSymbols = [];

    if (savedData) {
      const parsed = JSON.parse(savedData);
      previousSymbols = Array.isArray(parsed) ? parsed : [];
    }

    const result = await getNewListings(previousSymbols);

    if (
      Array.isArray(result.currentSymbols) &&
      result.currentSymbols.length > 0
    ) {
      await AsyncStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(result.currentSymbols)
      );
    }

    return {
      success: true,
      ...result
    };
  } catch (error) {
    return {
      success: false,
      baselineRequired: false,
      newListings: [],
      currentSymbols: [],
      error: error?.message || 'Unable to check new listings'
    };
  }
}
