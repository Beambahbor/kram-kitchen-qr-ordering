import { Suspense } from 'react';
import BillView from '@/components/BillView';

export default function BillRoutePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-sailom-flow" />}>
      <BillView />
    </Suspense>
  );
}
