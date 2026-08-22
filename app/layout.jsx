import './globals.css';
import { AuthProvider } from '@/context/AuthContext';
import { SocketProvider } from '@/context/SocketContext';
import Navbar from '@/components/Navbar';
import NotificationToast from '@/components/NotificationToast';

export const metadata = {
  title: 'HealthX — Real-Time Hospital Bed & ICU Availability System',
  description: 'Live municipal hospital bed tracking and emergency patient referral auto-escalation network.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="dark">
      <body className="bg-slate-950 text-slate-100 min-h-screen flex flex-col antialiased selection:bg-teal-500 selection:text-slate-950">
        <AuthProvider>
          <SocketProvider>
            <Navbar />
            <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
              {children}
            </main>
            <NotificationToast />
          </SocketProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
