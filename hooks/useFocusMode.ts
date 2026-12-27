import { useCallback, useSyncExternalStore } from 'react';

const STORAGE_KEY = 'coderev_focus_mode';
const CHANGE_EVENT = 'coderev:focus-mode';

function subscribe(onChange: () => void) {
  window.addEventListener('storage', onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

function getSnapshot() {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'on';
  } catch {
    return false;
  }
}

/** Focus mode hides difficulty and topic tags, because in an interview nobody tells you either. */
export function useFocusMode(): [boolean, () => void] {
  const enabled = useSyncExternalStore(subscribe, getSnapshot, () => false);
  const toggle = useCallback(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, getSnapshot() ? 'off' : 'on');
    } catch {
      return;
    }
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);
  return [enabled, toggle];
}
