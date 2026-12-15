import { Suspense } from 'react';
import MenuView from '@/components/MenuView';
import { getStore } from '@/lib/store';

export const revalidate = 30;

async function getInitialStorefrontData() {
  try {
    const store = getStore();
    const [menu, restaurant] = await Promise.all([store.getMenu(), store.getRestaurant()]);
    return { initialMenu: menu, initialRestaurant: restaurant };
  } catch {
    return { initialMenu: null, initialRestaurant: null };
  }
}

export default async function MenuRoutePage() {
  const { initialMenu, initialRestaurant } = await getInitialStorefrontData();
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#0C3B7A]" />}>
      <MenuView initialMenu={initialMenu} initialRestaurant={initialRestaurant} />
    </Suspense>
  );
}
