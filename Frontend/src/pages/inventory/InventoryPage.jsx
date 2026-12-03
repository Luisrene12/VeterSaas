import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { productsApi } from '../../api';
import Modal from '../../components/ui/Modal';
import toast from 'react-hot-toast';
import { useAuthStore } from '../../store/authStore';
import {
  Plus, Search, Package, AlertTriangle, ArrowUpDown, Trash2,
  Pill, Stethoscope, Syringe, PawPrint, LayoutGrid, List, Eye, Edit
} from 'lucide-react';

function ProductIcon({ item }) {
  const name = (item.name || '').toLowerCase();
  if (name.includes('vacuna')) return <Syringe size={22} className="text-sky-600" />;
  if (item.type === 'medication') return <Pill size={22} className="text-blue-600" />;
  if (item.type === 'service') return <Stethoscope size={22} className="text-indigo-600" />;
  return <Package size={22} className="text-amber-600" />;
}

const typeBadge = {
  product:    { label: 'Producto',    icon: PawPrint,    cls: 'bg-blue-50 text-blue-700 border-blue-200/70' },
  medication: { label: 'Medicamento', icon: Pill,        cls: 'bg-indigo-50 text-indigo-700 border-indigo-200/70' },
  service:    { label: 'Servicio',    icon: Stethoscope, cls: 'bg-sky-50 text-sky-700 border-sky-200/70' },
};

export default function InventoryPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [lowOnly, setLowOnly] = useState(false);
  const [viewMode, setViewMode] = useState('list');
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [adjustItem, setAdjustItem] = useState(null);
  const [detailItem, setDetailItem] = useState(null);
  const [adjustForm, setAdjustForm] = useState({ type: 'in', quantity: 1, notes: '' });
  const [form, setForm] = useState({
    name: '', sku: '', type: 'product', category_id: '', supplier_id: '',
    cost_price: 0, sale_price: 0, unit: 'unidad', manages_stock: true, stock: 0, min_stock: 5,
  });

  const { data, isLoading } = useQuery({
    queryKey: ['products', search, typeFilter, lowOnly, page],
    queryFn: () => productsApi.list({
      search,
      type: typeFilter,
      low_stock: lowOnly || undefined,
      page,
      per_page: 20,
    }).then(r => r.data),
    keepPreviousData: true,
  });
  const { data: categories = [] } = useQuery({ queryKey: ['categories'], queryFn: () => productsApi.categories().then(r => r.data) });
  const { data: suppliers = [] }  = useQuery({ queryKey: ['suppliers'], queryFn: () => productsApi.suppliers().then(r => r.data) });

  const createMut = useMutation({
    mutationFn: (d) => productsApi.create(d),
    onSuccess: () => {
      qc.invalidateQueries(['products']);
      setCreateOpen(false);
      setForm({ name: '', sku: '', type: 'product', category_id: '', supplier_id: '', cost_price: 0, sale_price: 0, unit: 'unidad', manages_stock: true, stock: 0, min_stock: 5 });
      toast.success('Ítem registrado');
    },
    onError: (e) => toast.error(e.response?.data?.message || 'Error al crear'),
  });

  const adjustMut = useMutation({
    mutationFn: ({ id, data }) => productsApi.adjustStock(id, data),
    onSuccess: () => { qc.invalidateQueries(['products']); setAdjustItem(null); toast.success('Stock actualizado'); },
  });

  const deleteMut = useMutation({
    mutationFn: (id) => productsApi.delete(id),
    onSuccess: () => { qc.invalidateQueries(['products']); toast.success('Eliminado'); },
  });

  const items = data?.data || [];
  const totalCount = data?.total ?? items.length;

  return (
    <div className="vet-page">
      {/* Hero Banner */}
      <div className="vet-hero flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <PawPrint size={96} className="pointer-events-none absolute right-72 -top-4 text-blue-300/20 -rotate-12" />
        <PawPrint size={56} className="pointer-events-none absolute left-1/2 bottom-0 text-blue-300/15 rotate-12" />

        <div className="relative z-10 flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-500 to-blue-600 text-white flex items-center justify-center shadow-lg shadow-blue-500/30 shrink-0">
            <Package size={27} />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">Inventario y Farmacia</h1>
            <p className="text-sm text-slate-600">Productos, medicamentos, insumos y servicios veterinarios</p>
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-4">
          <img
            src="/images/pets-hero.jpg"
            alt="Mascotas"
            onError={(e) => { e.currentTarget.style.display = 'none'; }}
            className="hidden lg:block h-24 w-auto object-contain mix-blend-multiply -my-5 select-none pointer-events-none rounded-xl"
          />
          {useAuthStore.getState().hasPermission('inventory.create') && (
            <button onClick={() => setCreateOpen(true)} className="vet-btn-primary shrink-0">
              <Plus size={18} /> Nuevo Producto / Servicio
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="vet-card p-3 flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={17} />
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Buscar por nombre, SKU o código de barras..."
            className="w-full pl-11 pr-4 py-2.5 rounded-full border border-blue-100 bg-slate-50/60 focus:bg-white text-sm outline-none focus:ring-4 focus:ring-blue-500/15 focus:border-blue-400 transition-all"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }}
          className="px-4 py-2.5 rounded-full border border-blue-100 bg-white text-sm font-medium text-slate-700 outline-none focus:ring-4 focus:ring-blue-500/15"
        >
          <option value="">Todos los tipos</option>
          <option value="product">Productos</option>
          <option value="medication">Medicamentos</option>
          <option value="service">Servicios</option>
        </select>
        <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-blue-100 bg-white hover:bg-amber-50/50 text-sm font-medium text-slate-700 cursor-pointer transition-colors">
          <input type="checkbox" checked={lowOnly} onChange={(e) => { setLowOnly(e.target.checked); setPage(1); }} className="rounded text-amber-600" />
          <AlertTriangle size={15} className="text-amber-500" /> Solo stock bajo
        </label>

        <div className="inline-flex items-center p-1 rounded-full bg-slate-100/80 border border-blue-100">
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className={`p-2 rounded-full transition-colors cursor-pointer ${viewMode === 'grid' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-500 hover:text-slate-800'}`}
            title="Vista tarjetas"
          >
            <LayoutGrid size={16} />
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`p-2 rounded-full transition-colors cursor-pointer ${viewMode === 'list' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-500 hover:text-slate-800'}`}
            title="Vista tabla"
          >
            <List size={16} />
          </button>
        </div>
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="space-y-2.5">
          {[...Array(5)].map((_, i) => <div key={i} className="h-16 bg-white/80 rounded-2xl animate-pulse border border-blue-100" />)}
        </div>
      ) : !items.length ? (
        <div className="vet-card p-14 text-center text-slate-400">
          <Package className="mx-auto mb-2 text-blue-200" size={40} />
          <p className="text-sm">Sin ítems en inventario</p>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {items.map((p) => {
            const isLow = p.manages_stock && Number(p.stock) <= Number(p.min_stock);
            const tb = typeBadge[p.type] || typeBadge.product;
            return (
              <div key={p.id} className="vet-card-hover p-4 space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-slate-50 to-blue-50 border border-blue-100 flex items-center justify-center shrink-0">
                    <ProductIcon item={p} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-sm text-slate-900 truncate">{p.name}</p>
                    <p className="text-xs text-slate-400 truncate">{p.sku || 'Sin SKU'}</p>
                  </div>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <span className="font-extrabold text-blue-700 text-sm">Bs {Number(p.sale_price).toFixed(2)}</span>
                  {p.manages_stock ? (
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold ${isLow ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${isLow ? 'bg-rose-500' : 'bg-emerald-500'}`} />
                      {Number(p.stock).toFixed(2)} {p.unit}
                    </span>
                  ) : (
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${tb.cls}`}>{tb.label}</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="vet-table-wrap overflow-x-auto">
          <table className="vet-table">
            <thead className="vet-thead">
              <tr>
                <th className="px-5 py-3.5 text-left">Nombre / SKU</th>
                <th className="px-4 py-3.5 text-left">Tipo</th>
                <th className="px-4 py-3.5 text-right">Costo</th>
                <th className="px-4 py-3.5 text-right">Precio Venta</th>
                <th className="px-4 py-3.5 text-center">Stock</th>
                <th className="px-5 py-3.5 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="vet-tbody">
              {items.map((p) => {
                const isLow = p.manages_stock && Number(p.stock) <= Number(p.min_stock);
                const tb = typeBadge[p.type] || typeBadge.product;
                const TypeIcon = tb.icon;
                return (
                  <tr key={p.id} className="vet-tr">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-slate-50 to-blue-50 border border-blue-100/80 flex items-center justify-center shrink-0">
                          <ProductIcon item={p} />
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900">{p.name}</div>
                          <div className="text-xs text-slate-400">
                            {p.sku || 'Sin SKU'}{p.category ? ` • ${p.category.name}` : ''}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-semibold ${tb.cls}`}>
                        <TypeIcon size={12} /> {tb.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right text-slate-600 font-medium">Bs {Number(p.cost_price).toFixed(2)}</td>
                    <td className="px-4 py-3 text-right font-extrabold text-slate-900">Bs {Number(p.sale_price).toFixed(2)}</td>
                    <td className="px-4 py-3 text-center">
                      {p.manages_stock ? (
                        <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${isLow ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}>
                          <span className={`w-2 h-2 rounded-full ${isLow ? 'bg-rose-500' : 'bg-emerald-500'}`} />
                          {Number(p.stock).toFixed(2)} {p.unit}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-600 text-xs font-semibold">
                          <span className="w-2 h-2 rounded-full bg-indigo-400" /> Servicio
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => setDetailItem(p)}
                          className="w-8 h-8 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-600 flex items-center justify-center transition-colors cursor-pointer"
                          title="Ver detalle"
                        >
                          <Eye size={15} />
                        </button>
                        {useAuthStore.getState().hasPermission('inventory.edit') && p.manages_stock && (
                          <button
                            onClick={() => setAdjustItem(p)}
                            className="w-8 h-8 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-600 flex items-center justify-center transition-colors cursor-pointer"
                            title="Ajustar stock"
                          >
                            <Edit size={15} />
                          </button>
                        )}
                        {useAuthStore.getState().hasPermission('inventory.delete') && (
                          <button
                            onClick={() => { if (window.confirm(`¿Eliminar ${p.name}?`)) deleteMut.mutate(p.id); }}
                            className="w-8 h-8 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 flex items-center justify-center transition-colors cursor-pointer"
                            title="Eliminar"
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination Footer */}
      {items.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-sm text-slate-600">
          <span>
            Mostrando <strong>{data?.from || 1} - {data?.to || items.length}</strong> de <strong>{totalCount}</strong> productos
          </span>
          <div className="flex items-center gap-1.5">
            <button
              disabled={page <= 1}
              onClick={() => setPage(p => p - 1)}
              className="px-3.5 py-1.5 rounded-xl border border-blue-100 bg-white text-xs font-semibold disabled:opacity-40 hover:bg-blue-50 cursor-pointer"
            >
              ← Anterior
            </button>
            <span className="w-8 h-8 rounded-xl bg-blue-600 text-white text-xs font-bold flex items-center justify-center shadow-xs">
              {data?.current_page || 1}
            </span>
            <button
              disabled={page >= (data?.last_page || 1)}
              onClick={() => setPage(p => p + 1)}
              className="px-3.5 py-1.5 rounded-xl border border-blue-100 bg-white text-xs font-semibold disabled:opacity-40 hover:bg-blue-50 cursor-pointer"
            >
              Siguiente →
            </button>
          </div>
        </div>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Nuevo Producto / Servicio">
        <form onSubmit={(e) => {
          e.preventDefault();
          const payload = { ...form };
          if (!payload.category_id) delete payload.category_id;
          if (!payload.supplier_id) delete payload.supplier_id;
          createMut.mutate(payload);
        }} className="space-y-4">
          <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-gradient-to-r from-purple-50 via-indigo-50 to-blue-50 border border-indigo-100">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 text-white flex items-center justify-center shadow-sm shrink-0">
              <Package size={20} />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">Catálogo de Inventario y Servicios</p>
              <p className="text-xs text-slate-500">Define precios, stock mínimo y categoría para el POS</p>
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="vet-label">Nombre *</label>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="vet-input" />
            </div>
            <div>
              <label className="vet-label">Tipo *</label>
              <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value, manages_stock: e.target.value !== 'service' })} className="vet-input">
                <option value="product">Producto</option>
                <option value="medication">Medicamento</option>
                <option value="service">Servicio</option>
              </select>
            </div>
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="vet-label">SKU</label>
              <input value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} className="vet-input" />
            </div>
            <div>
              <label className="vet-label">Categoría</label>
              <select value={form.category_id} onChange={(e) => setForm({ ...form, category_id: e.target.value })} className="vet-input">
                <option value="">Sin categoría</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="vet-label">Proveedor</label>
              <select value={form.supplier_id} onChange={(e) => setForm({ ...form, supplier_id: e.target.value })} className="vet-input">
                <option value="">Sin proveedor</option>
                {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
          </div>
          <div className="grid sm:grid-cols-4 gap-3">
            <div>
              <label className="vet-label">Costo (Bs)</label>
              <input type="number" step="0.01" value={form.cost_price} onChange={(e) => setForm({ ...form, cost_price: e.target.value })} className="vet-input" />
            </div>
            <div>
              <label className="vet-label">Precio Venta *</label>
              <input type="number" step="0.01" required value={form.sale_price} onChange={(e) => setForm({ ...form, sale_price: e.target.value })} className="vet-input" />
            </div>
            {form.manages_stock && (
              <>
                <div>
                  <label className="vet-label">Stock Inicial</label>
                  <input type="number" step="0.01" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} className="vet-input" />
                </div>
                <div>
                  <label className="vet-label">Stock Mínimo</label>
                  <input type="number" step="0.01" value={form.min_stock} onChange={(e) => setForm({ ...form, min_stock: e.target.value })} className="vet-input" />
                </div>
              </>
            )}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="vet-btn-secondary">Cancelar</button>
            <button type="submit" className="vet-btn-primary">Guardar</button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(adjustItem)} onClose={() => setAdjustItem(null)} title={`Ajustar Stock: ${adjustItem?.name}`} size="sm">
        <form onSubmit={(e) => { e.preventDefault(); adjustMut.mutate({ id: adjustItem.id, data: adjustForm }); }} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="vet-label">Movimiento</label>
              <select value={adjustForm.type} onChange={(e) => setAdjustForm({ ...adjustForm, type: e.target.value })} className="vet-input">
                <option value="in">Entrada (+)</option>
                <option value="out">Salida (-)</option>
                <option value="adjustment">Fijar total</option>
              </select>
            </div>
            <div>
              <label className="vet-label">Cantidad</label>
              <input type="number" step="0.01" min={0.01} required value={adjustForm.quantity} onChange={(e) => setAdjustForm({ ...adjustForm, quantity: e.target.value })} className="vet-input" />
            </div>
          </div>
          <input value={adjustForm.notes} onChange={(e) => setAdjustForm({ ...adjustForm, notes: e.target.value })} placeholder="Motivo (compra, merma, inventario)..." className="vet-input" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAdjustItem(null)} className="vet-btn-secondary">Cancelar</button>
            <button type="submit" className="vet-btn-primary">Aplicar</button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(detailItem)} onClose={() => setDetailItem(null)} title={detailItem?.name} size="sm">
        {detailItem && (
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between py-2 border-b border-slate-100">
              <span className="text-slate-500">SKU</span>
              <span className="font-mono font-semibold text-slate-800">{detailItem.sku || 'Sin SKU'}</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-slate-100">
              <span className="text-slate-500">Categoría</span>
              <span className="font-semibold text-slate-800">{detailItem.category?.name || 'General'}</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-slate-100">
              <span className="text-slate-500">Costo</span>
              <span className="font-semibold text-slate-800">Bs {Number(detailItem.cost_price).toFixed(2)}</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-slate-100">
              <span className="text-slate-500">Precio Venta</span>
              <span className="font-extrabold text-blue-700">Bs {Number(detailItem.sale_price).toFixed(2)}</span>
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="text-slate-500">Stock Actual</span>
              <span className="font-bold text-slate-900">
                {detailItem.manages_stock ? `${Number(detailItem.stock).toFixed(2)} ${detailItem.unit}` : 'Servicio'}
              </span>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
