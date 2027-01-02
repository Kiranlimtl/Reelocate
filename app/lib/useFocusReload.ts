import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { AppState } from 'react-native';

// Runs load when the tab comes into view, and when the app returns to the foreground on it.
export function useFocusReload(load: () => void) {
  useFocusEffect(
    useCallback(() => {
      load();
      const sub = AppState.addEventListener('change', (s) => s === 'active' && load());
      return () => sub.remove();
    }, [load]),
  );
}
