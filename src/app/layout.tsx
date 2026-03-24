import type { Metadata } from 'next';
import './globals.css';
import Footer from '@/components/footer/Footer';
import Header from '@/components/header/Header';
import { Toaster } from '@/components/ui/sonner';
import NetworkProvider from '@/provider/NetworkProvider';
import { TooltipProvider } from '@/components/ui/tooltip';
import TransactionModalProvider from '@/provider/TransactionModalProvider';

export const metadata: Metadata = {
  title: 'Fluid tokens | Minswap - CIP113',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang='en' className='dark'>
      <body className={`antialiased`}>
        {' '}
        <TooltipProvider delayDuration={0}>
          <NetworkProvider>
            <TransactionModalProvider>
              <Header />
              <main className='container m-auto p-4'>{children}</main>
              <Footer />

              <Toaster
                position='top-center'
                richColors
                closeButton
                toastOptions={{
                  duration: 5000,
                }}
              />
            </TransactionModalProvider>
          </NetworkProvider>
        </TooltipProvider>
      </body>
    </html>
  );
}
