

import AsyncStorage from '@react-native-async-storage/async-storage';

import { getNewListings } from './newListings';

const STORAGE_KEY =
  '@freedom_ai_binance_listing_baseline_v1';

export async function checkAndSaveNewListings() {
  try {
    const savedData = await AsyncStorage.getItem(
      STORAGE_KEY
    );

    let previousSymbols = [];

    if (savedData) {
      try {
        const parsed = JSON.parse(savedData);

        if (Array.isArray(parsed)) {
          previousSymbols = parsed.filter(
            symbol => typeof symbol === 'string'
          );
        }
      } catch {
        previousSymbols = [];
      }
    }

    const result = await getNewListings(
      previousSymbols
    );

    if (
      !result ||
      !Array.isArray(result.currentSymbols)
    ) {
      throw new Error(
        'Invalid Binance listing data'
      );
    }

    if (result.currentSymbols.length > 0) {
      await AsyncStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(result.currentSymbols)
      );
    }

    return {
      success: true,
      baselineRequired: Boolean(
        result.baselineRequired
      ),
      currentSymbols: result.currentSymbols,
      newListings: Array.isArray(result.newListings)
        ? result.newListings
        : [],
      detectedAt:
        result.detectedAt ||
        new Date().toISOString(),
    };
  } catch (error) {
    return {
      success: false,
      baselineRequired: false,
      currentSymbols: [],
      newListings: [],
      detectedAt: null,
      error:
        error?.message ||
        'Unable to check new Binance listings',
    };
  }
}
