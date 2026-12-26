import { useMemo, useState, type FormEvent } from 'react';
import { CURRENCY, useApp } from '../app-context';
import { productSales } from '../sales';
import { useStore } from '../store';
import type { Product } from '../types';
import { Button, Dialog, Field, Input } from '../ui';
import { BigMoney, Meter } from './pieces';
import { View } from './shared';

/** Precio y stock de cada producto. El stock baja solo al confirmar el pago. */
export function ProductsPanel() {
  const { t } = useApp();
  const { products, orders, now } = useStore();
  const [editing, setEditing] = useState<Product | 'new' | null>(null);
  const low = useMemo(() => new Set(productSales(products, orders, now).filter((row) => row.low).map((row) => row.product.id)), [products, orders, now]);

  return (
    <View title={t.products.title} subtitle={t.products.subtitle} action={{ label: t.products.new, onClick: () => setEditing('new') }}>
      {products.length === 0 ? (
        <div className="db-empty-state">
          <h2>{t.products.empty}</h2>
          <p>{t.products.emptyHint}</p>
          <div className="db-empty-actions">
            <Button variant="primary" onClick={() => setEditing('new')}>
              {t.products.new}
            </Button>
          </div>
        </div>
      ) : null}
      {products.length > 0 ? (
        <ul className="db-products">
          {products.map((product) => (
            <li key={product.id} className="db-box db-product" data-vt={`ui-product-${product.id}`}>
              <h2>
                <button type="button" className="db-cover" aria-label={t.products.edit(product.name)} onClick={() => setEditing(product)}>
                  {product.name}
                </button>
              </h2>
              <BigMoney amount={product.price} />
              {product.stock === null ? null : <Meter value={product.stock / Math.max(1, product.stockFull)} warn={low.has(product.id)} />}
              <p className="db-product-foot">
                <span data-warn={low.has(product.id) ? '' : undefined}>
                  {product.stock === null ? t.products.noStock : low.has(product.id) ? t.products.onlyLeft(product.stock) : t.products.units(product.stock)}
                </span>
                <span className="db-link" aria-hidden="true">
                  {t.products.editShort}
                </span>
              </p>
            </li>
          ))}
        </ul>
      ) : null}
      <Dialog open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' || !editing ? t.products.new : t.products.edit(editing.name)} size="md">
        <ProductForm product={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />
      </Dialog>
    </View>
  );
}

function ProductForm({ product, onClose }: { product: Product | null; onClose(): void }) {
  const { t, announce } = useApp();
  const { products, createProduct, updateProduct, removeProduct } = useStore();
  const [name, setName] = useState(product?.name ?? '');
  const [code, setCode] = useState(product?.code ?? '');
  const [price, setPrice] = useState(product ? String(product.price) : '');
  const [stock, setStock] = useState(product ? String(product.stock ?? '') : '');
  /** Los errores se muestran recién al intentar guardar. */
  const [checked, setChecked] = useState(false);

  const errors = {
    name: name.trim() ? undefined : t.required,
    code: product ? undefined : !/^[A-Z0-9]+$/.test(code) ? t.products.codeHint : products.some((p) => p.code === code) ? t.products.codeTaken : undefined,
    // Un campo vacío no es cero: se avisa.
    price: price.trim() !== '' && Number(price) >= 0 ? undefined : t.positive,
    // En el stock, vacío significa que no se lleva la cuenta.
    stock: Number.isInteger(Number(stock)) ? undefined : t.wholeStock,
  };

  function submit(event: FormEvent) {
    event.preventDefault();
    setChecked(true);
    if (Object.values(errors).some(Boolean)) return;
    const values = { name: name.trim(), price: Number(price), stock: stock.trim() === '' ? null : Number(stock) };
    if (product) updateProduct(product.id, values);
    else createProduct({ ...values, code });
    announce(t.products.saved);
    onClose();
  }

  return (
    <form className="db-task-form" onSubmit={submit} noValidate>
      <Field label={t.products.name} error={checked ? errors.name : undefined} className="db-span-all">
        <Input value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} autoFocus />
      </Field>
      {product ? null : (
        <Field label={t.products.code} hint={t.products.codeHint} error={checked ? errors.code : undefined} className="db-span-all">
          <Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} required maxLength={8} autoComplete="off" />
        </Field>
      )}
      <Field label={t.products.price(CURRENCY)} error={checked ? errors.price : undefined}>
        <Input type="number" inputMode="decimal" min={0} step="any" value={price} onChange={(e) => setPrice(e.target.value)} required />
      </Field>
      <Field label={t.products.stock} hint={t.products.stockHint} error={checked ? errors.stock : undefined}>
        <Input type="number" inputMode="numeric" step={1} value={stock} onChange={(e) => setStock(e.target.value)} />
      </Field>
      {product ? (
        <div className="db-quiet-actions db-span-all">
          <button type="button" data-kind="danger" onClick={() => { onClose(); removeProduct(product); }}>
            {t.products.remove}
          </button>
        </div>
      ) : null}
      <div className="ui-dialog-actions db-span-all">
        <Button type="button" variant="outline" onClick={onClose}>
          {t.cancel}
        </Button>
        <Button type="submit" variant="primary">
          {t.save}
        </Button>
      </div>
    </form>
  );
}
