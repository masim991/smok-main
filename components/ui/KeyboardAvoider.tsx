import { type ReactNode, useEffect, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, type StyleProp, type ViewStyle } from 'react-native';

// On Android, React Native measures the keyboard again when it closes and leaves a gap as tall as the system bars.
export function KeyboardAvoider({ style, androidOnly = false, children }: { style?: StyleProp<ViewStyle>; androidOnly?: boolean; children: ReactNode }) {
  const android = Platform.OS === 'android';
  const [open, setOpen] = useState(() => android && Keyboard.isVisible());

  useEffect(() => {
    if (!android) return;
    const subscriptions = [
      Keyboard.addListener('keyboardDidShow', () => setOpen(true)),
      Keyboard.addListener('keyboardDidHide', () => setOpen(false)),
    ];
    return () => subscriptions.forEach(s => s.remove());
  }, [android]);

  return (
    <KeyboardAvoidingView style={style} behavior="padding" enabled={android ? open : !androidOnly}>
      {children}
    </KeyboardAvoidingView>
  );
}
