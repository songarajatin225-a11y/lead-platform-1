'use client';

import { useAsync } from '@/lib/client/useAsync';
import { getAllProducts } from '@/lib/client/queries';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { PageHeader } from '@/components/ui/display';
import { Loaded } from '@/components/ui/states';
import { ProductManager } from '@/components/admin/ProductManager';

export default function ProductsPage() {
  return (
    <AuthGuard roles={['admin']}>
      <Products />
    </AuthGuard>
  );
}

function Products() {
  const state = useAsync(() => getAllProducts(), []);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Products"
        subtitle="The capability list booth staff choose from during capture."
      />
      <Loaded state={state} label="Loading products">
        {(products) => <ProductManager products={products} onChanged={state.reload} />}
      </Loaded>
    </div>
  );
}
