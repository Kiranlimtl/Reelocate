import { Tabs } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { BadgeContext, REVIEWABLE } from '@/lib/reels';
import { supabase } from '@/lib/supabase';

export default function TabLayout() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    async function refresh() {
      const { count: n, error } = await supabase
        .from('reels')
        .select('id', { count: 'exact', head: true })
        .in('status', REVIEWABLE);
      if (!error) setCount(n ?? 0); // offline: keep the last number
    }
    refresh();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    return () => sub.remove();
  }, []);

  return (
    <BadgeContext.Provider value={setCount}>
      <Tabs>
        <Tabs.Screen
          name="index"
          options={{
            title: 'Map',
            tabBarIcon: ({ color }) => <SymbolView name={{ ios: 'map', android: 'map', web: 'map' }} tintColor={color} size={28} />,
          }}
        />
        <Tabs.Screen
          name="inbox"
          options={{
            title: 'Inbox',
            tabBarBadge: count || undefined,
            tabBarIcon: ({ color }) => <SymbolView name={{ ios: 'tray', android: 'inbox', web: 'inbox' }} tintColor={color} size={28} />,
          }}
        />
        <Tabs.Screen
          name="settings"
          options={{
            title: 'Settings',
            tabBarIcon: ({ color }) => <SymbolView name={{ ios: 'gear', android: 'settings', web: 'settings' }} tintColor={color} size={28} />,
          }}
        />
      </Tabs>
    </BadgeContext.Provider>
  );
}
