import { Suspense } from 'react';
import MenuView from '@/components/MenuView';

export default function HomePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-sailom-flow" />}>
      <MenuView />
    </Suspense>
  );
}
