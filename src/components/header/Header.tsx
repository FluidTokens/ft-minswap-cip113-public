import FluidLogo from '@/components/logo/FluidLogo';
import ConnectWalletModal from '@/components/modal/ConnectWalletModal';
import { AppRoute } from '@/shared/route';
import Link from 'next/link';

function Header() {
  return (
    <header className='container mx-auto flex justify-between px-6 py-4'>
      <FluidLogo withLink />
      <nav className='flex gap-2'>
        <Link href={AppRoute.HOME}>Swap</Link>
        <Link href={AppRoute.DASHBOARD}>Dashboard</Link>
      </nav>
      <div className='flex items-center space-x-2'>
        <ConnectWalletModal />
      </div>
    </header>
  );
}

export default Header;
