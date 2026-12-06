import { useSyncExternalStore } from 'react';

import { diagnosticSession } from '../services/diagnosticSession';

export function useDiagnosticSession() {
  return useSyncExternalStore(diagnosticSession.subscribe, diagnosticSession.getState);
}
