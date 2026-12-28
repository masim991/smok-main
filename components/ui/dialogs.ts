import i18n from 'i18next'
import { Alert, Platform } from 'react-native'

// Alert buttons never fire on react-native-web, so web falls back to the browser dialogs.
export function confirmAction(opts: {
  title: string
  message: string
  confirmLabel: string
  cancelLabel: string
  destructive?: boolean
  onConfirm: () => void | Promise<void>
}) {
  if (Platform.OS === 'web') {
    if (window.confirm(`${opts.title}\n\n${opts.message}`)) void opts.onConfirm()
    return
  }
  Alert.alert(opts.title, opts.message, [
    { text: opts.cancelLabel, style: 'cancel' },
    { text: opts.confirmLabel, style: opts.destructive ? 'destructive' : 'default', onPress: () => { void opts.onConfirm() } },
  ])
}

export function notify(title: string, message?: string) {
  if (Platform.OS === 'web') window.alert(message ? `${title}\n\n${message}` : title)
  else Alert.alert(title, message, [{ text: i18n.t('common.ok') }]) // without a button Android writes an English "OK"
}
