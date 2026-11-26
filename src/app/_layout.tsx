import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { getDatabase } from '@/db/database';
import { View, ActivityIndicator, Text } from 'react-native';
import { colors } from '@/theme/colors';

export default function RootLayout() {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { getDatabase().then(() => setReady(true)).catch((e) => setError(String(e))); }, []);
  if (!ready) return <View style={{flex:1,backgroundColor:colors.bg,alignItems:'center',justifyContent:'center',padding:24}}>{error ? <Text style={{color:'white',textAlign:'center'}}>Could not open local database: {error}</Text> : <ActivityIndicator color={colors.pink}/>}</View>;
  return <Stack screenOptions={{headerShown:false,contentStyle:{backgroundColor:colors.bg}}}><Stack.Screen name="(tabs)"/><Stack.Screen name="habit/[id]" options={{headerShown:false}}/><Stack.Screen name="habit/new" options={{presentation:'transparentModal',animation:'fade',headerShown:false,contentStyle:{backgroundColor:'transparent'}}}/><Stack.Screen name="habit/edit/[id]" options={{presentation:'modal',headerShown:false}}/><Stack.Screen name="checkin/edit/[id]" options={{presentation:'modal',headerShown:false}}/></Stack>;
}