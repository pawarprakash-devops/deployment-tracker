import type { Metadata } from 'next';
import { Suspense } from 'react';
import '../(v2)/tokens.css';
import '../(v2)/shell.css';
import AppShell from '../(v2)/AppShell';
import ClientOnly from '../(v2)/ClientOnly';
import { ShellProvider } from '../(v2)/ctx';

export const metadata: Metadata = {
  title: 'VidAI Delivery - Admin tools',
  description: 'Edit and import deploys, manage environments, freeze windows, branch compare and release notes',
};

// The previous dashboard. The Pulse design at / does not draw these tools, so they stay available here.
export default function ManageLayout({ children }: { children: React.ReactNode }) {
  return (
    <ShellProvider>
      <ClientOnly>
        <Suspense fallback={null}>
          <AppShell>{children}</AppShell>
        </Suspense>
      </ClientOnly>
    </ShellProvider>
  );
}
