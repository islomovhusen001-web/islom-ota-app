import React from 'react';
import { PosProvider, usePos } from './context/PosContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ToastContainer } from './components/ToastContainer';
import { OfflineBanner } from './components/OfflineBanner';
import { AuthGateScreen } from './components/AuthGateScreen';
import { AdminShell } from './components/admin/AdminShell';
import { WaiterPosView } from './components/waiter/WaiterPosView';

function PosRouter() {
  const { posSession } = usePos();

  if (!posSession) {
    return <AuthGateScreen />;
  }

  // Enforce strict role separation: Waiters can NEVER render AdminShell
  if (posSession.role === 'ADMIN') {
    return <AdminShell />;
  }

  return <WaiterPosView />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <PosProvider>
        <OfflineBanner />
        <ToastContainer />
        <PosRouter />
      </PosProvider>
    </ErrorBoundary>
  );
}
