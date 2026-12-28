import { useCallback } from 'react'
import { BackHandler } from 'react-native'
import { useFocusEffect } from 'expo-router'

// Android's back button closes something that is not a Modal. Pass null while there is nothing to close.
// Only while the tab is in front: tabs stay mounted behind each other.
export function useBackToClose(onClose: (() => void) | null) {
  useFocusEffect(useCallback(() => {
    if (!onClose) return
    const back = BackHandler.addEventListener('hardwareBackPress', () => { onClose(); return true })
    return () => back.remove()
  }, [onClose]))
}
