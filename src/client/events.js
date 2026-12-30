import { METADATA_CHANGED_EVENT } from './constants.js'

/** Notifies the native-sidebar bridge after this page saves profile metadata. */
export function announceMetadataChange() {
  try {
    window.dispatchEvent(new Event(METADATA_CHANGED_EVENT))
  } catch {
    /* The panel already has its own updated state. */
  }
}
