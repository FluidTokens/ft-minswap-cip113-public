import SwapForm from '@/components/form/SwapForm';

export default function Home() {
  return (
    <div className='max-w-page w-full py-4'>
      <section className='mx-auto flex min-h-[70svh] w-full max-w-3xl flex-col items-center justify-center space-y-8'>
        <h1 className='text-center text-4xl font-bold tracking-tight md:text-5xl'>
          Trade your favorite Cardano CIP113 tokens
        </h1>
        <div className='max-w-lg'>
          <SwapForm />
        </div>
      </section>
    </div>
  );
}
