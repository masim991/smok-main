import React from 'react';
import { Redirect } from 'expo-router';

// The tab layout waits for the saved session and sends signed-out users to login.
// Deciding here, before the session is restored, sent signed-in users to login on every launch.
export default function Index() {
  return <Redirect href={{ pathname: '/(tabs)/home' } as any} />;
}
