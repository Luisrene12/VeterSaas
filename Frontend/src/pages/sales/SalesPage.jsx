import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { salesApi, cashApi, productsApi, clientsApi, settingsApi, openPdfWithAuth } from '../../api';
import Modal from '../../components/ui/Modal';
import toast from 'react-hot-toast';
import {
  ShoppingCart, Plus, Trash2, FileDown, Lock, Unlock, Search,
  CreditCard, Clock, Package, Pill, Stethoscope, Syringe, PawPrint,
  Info, Calculator, Banknote, Heart, Edit, QrCode, Receipt, Save, Wallet
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';

const PAY_STATUS_MAP = {
  paid:    { label: 'Pagada',    cls: 'bg-emerald-50 text-emerald-700 border-emerald-200/70' },
  partial: { label: 'Parcial',   cls: 'bg-amber-50 text-amber-700 border-amber-200/70' },
  pending: { label: 'Pendiente', cls: 'bg-rose-50 text-rose-700 border-rose-200/70' },
};

const PAY_METHOD_MAP = {
  cash:     { label: 'Efectivo',      cls: 'bg-blue-50 text-blue-700 border-blue-200/70',     icon: Banknote },
  qr:       { label: 'QR',            cls: 'bg-purple-50 text-purple-700 border-purple-200/70', icon: QrCode },
  card:     { label: 'Tarjeta',       cls: 'bg-emerald-50 text-emerald-700 border-emerald-200/70', icon: CreditCard },
  transfer: { label: 'Transferencia', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200/70', icon: Wallet },
};

function ProductIcon({ product }) {
  const name = (product.name || '').toLowerCase();
  if (name.includes('vacuna')) {
    return <Syringe size={24} className="text-sky-600" />;
  }
  if (product.type === 'medication') {
    return <Pill size={24} className="text-blue-600" />;
  }
  if (product.type === 'service') {
    return <Stethoscope size={24} className="text-indigo-600" />;
  }
  return <Package size={24} className="text-amber-600" />;
}

export default function SalesPage() {
  const qc = useQueryClient();
  const { user, hasPermission } = useAuthStore();
  const isAdmin = user?.system_role === 'super_admin' || (user?.roles || []).some(r => (typeof r === 'string' ? r : r?.name) === 'tenant-admin');
  const canDeleteSale = user?.system_role === 'super_admin' || hasPermission('sales.delete');
  const [tab, setTab] = useState('pos');
  const [searchProd, setSearchProd] = useState('');
  const [searchSales, setSearchSales] = useState('');
  const [editingSale, setEditingSale] = useState(null);
  const [editForm, setEditForm] = useState({ client_id: '', discount: 0, payment_method: 'cash', paid: '', notes: '', items: [] });
  const [cart, setCart] = useState([]);
  const [clientId, setClientId] = useState('');
  const [discount, setDiscount] = useState(0);
  const [payMethod, setPayMethod] = useState('cash');
  const [paidAmount, setPaidAmount] = useState('');
  const [openModal, setOpenModal] = useState(false);
  const [closeModal, setCloseModal] = useState(false);
  const [productModal, setProductModal] = useState(false);
  const [newProd, setNewProd] = useState({ name: '', sku: '', type: 'product', cost_price: 0, sale_price: '', stock: 10, min_stock: 3, manages_stock: true });
  const [openingBalance, setOpeningBalance] = useState('0');
  const [closingBalance, setClosingBalance] = useState('0');

  const { data: register } = useQuery({ queryKey: ['cash-current'], queryFn: () => cashApi.current().then(r => r.data) });
  const { data: products = [] } = useQuery({ queryKey: ['products-pos', searchProd], queryFn: () => productsApi.list({ search: searchProd, per_page: 50 }).then(r => r.data.data) });
  const { data: clients = [] } = useQuery({ queryKey: ['clients-select'], queryFn: () => clientsApi.list({ per_page: 200 }).then(r => r.data.data) });
  const { data: branches = [] } = useQuery({ queryKey: ['branches'], queryFn: () => settingsApi.branches().then(r => r.data) });
  const { data: salesData } = useQuery({
    queryKey: ['sales', searchSales],
    queryFn: () => salesApi.list({ search: searchSales || undefined }).then(r => r.data),
  });

  const openCashMut = useMutation({
    mutationFn: (d) => cashApi.open(d),
    onSuccess: () => { qc.invalidateQueries(['cash-current']); setOpenModal(false); toast.success('Caja abierta'); },
    onError: (e) => toast.error(e.response?.data?.message || 'Error al abrir caja'),
  });

  const closeCashMut = useMutation({
    mutationFn: (d) => cashApi.close(register.id, d),
    onSuccess: () => { qc.invalidateQueries(['cash-current']); setCloseModal(false); toast.success('Caja cerrada'); },
    onError: (e) => toast.error(e.response?.data?.message || 'Error al cerrar caja'),
  });

  const createProdMut = useMutation({
    mutationFn: (d) => productsApi.create(d),
    onSuccess: (res) => {
      qc.invalidateQueries(['products-pos']);
      qc.invalidateQueries(['products']);
      setProductModal(false);
      setNewProd({ name: '', sku: '', type: 'product', cost_price: 0, sale_price: '', stock: 10, min_stock: 3, manages_stock: true });
      addToCart(res.data);
      toast.success('Producto creado y agregado al ticket');
    },
    onError: (e) => toast.error(e.response?.data?.message || 'Error al registrar producto'),
  });

  const saleMut = useMutation({
    mutationFn: (d) => salesApi.create(d),
    onSuccess: (res) => {
      qc.invalidateQueries(['sales']);
      qc.invalidateQueries(['cash-current']);
      qc.invalidateQueries(['products-pos']);
      qc.invalidateQueries(['dashboard']);
      setCart([]);
      setDiscount(0);
      setPaidAmount('');
      toast.success(`Venta ${res.data.invoice_number} registrada`);
      if (window.confirm('¿Imprimir comprobante en PDF?')) {
        openPdfWithAuth(`/v1/pdf/sales/${res.data.id}/receipt`);
      }
    },
    onError: (e) => toast.error(e.response?.data?.message || 'Error al registrar venta'),
  });

  const updateSaleMut = useMutation({
    mutationFn: ({ id, data }) => salesApi.update(id, data),
    onSuccess: () => {
      qc.invalidateQueries(['sales']);
      qc.invalidateQueries(['products-pos']);
      qc.invalidateQueries(['products']);
      qc.invalidateQueries(['cash-current']);
      qc.invalidateQueries(['dashboard']);
      setEditingSale(null);
      toast.success('Venta actualizada correctamente');
    },
    onError: (e) => toast.error(e.response?.data?.message || 'Error al actualizar venta'),
  });

  const deleteSaleMut = useMutation({
    mutationFn: (id) => salesApi.delete(id),
    onSuccess: (res) => {
      qc.invalidateQueries(['sales']);
      qc.invalidateQueries(['products-pos']);
      qc.invalidateQueries(['products']);
      qc.invalidateQueries(['cash-current']);
      qc.invalidateQueries(['dashboard']);
      toast.success(res.data?.message || 'Venta eliminada y stock restaurado');
    },
    onError: (e) => toast.error(e.response?.data?.message || 'Error al eliminar venta'),
  });

  const openEditSale = (s) => {
    setEditingSale(s);
    setEditForm({
      client_id: s.client_id || '',
      discount: Number(s.discount || 0),
      payment_method: s.payments?.[0]?.method || 'cash',
      paid: Number(s.paid || 0),
      notes: s.notes || '',
      items: (s.items || []).map((it) => ({
        id: it.id,
        product_id: it.product_id,
        name: it.name,
        type: it.type || 'product',
        quantity: Number(it.quantity),
        unit_price: Number(it.unit_price),
      })),
    });
  };

  const addToCart = (p) => {
    const avail = Number(p.stock || 0);
    if (p.manages_stock && avail <= 0) {
      return toast.error(`"${p.name}" está agotado y no se puede vender`);
    }
    const existing = cart.find((x) => x.product_id === p.id);
    if (p.manages_stock && existing && existing.quantity + 1 > avail) {
      return toast.error(`Stock máximo disponible para "${p.name}": ${avail}`);
    }
    setCart((prev) => {
      const idx = prev.findIndex((x) => x.product_id === p.id);
      if (idx >= 0) {
        return prev.map((x, i) => i === idx ? { ...x, quantity: x.quantity + 1 } : x);
      }
      return [...prev, {
        product_id: p.id, name: p.name, type: p.type, quantity: 1,
        unit_price: Number(p.sale_price), discount: 0,
        manages_stock: Boolean(p.manages_stock), max_stock: avail,
      }];
    });
  };

  const subtotal = cart.reduce((acc, i) => acc + i.quantity * i.unit_price, 0);
  const total = Math.max(0, subtotal - Number(discount || 0));
  const selectedClient = clients.find((c) => String(c.id) === String(clientId));

  const handleCheckout = () => {
    if (!cart.length) return toast.error('Agrega productos o servicios al carrito');
    const amount = paidAmount === '' ? total : Number(paidAmount);
    saleMut.mutate({
      branch_id: branches[0]?.id || 1,
      client_id: clientId || null,
      discount: Number(discount || 0),
      items: cart,
      payment: { amount, method: payMethod },
    });
  };

  return (
    <div className="vet-page">
      {/* Hero Banner */}
      <div className="vet-hero flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <PawPrint size={96} className="pointer-events-none absolute left-1/2 -top-4 text-blue-300/20 -rotate-12" />

        <div className="relative z-10 flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-500 to-blue-600 text-white flex items-center justify-center shadow-lg shadow-blue-500/30 shrink-0">
            <ShoppingCart size={26} />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">Facturación y Caja (POS)</h1>
            <p className="text-sm text-slate-600">Punto de venta, cobro de servicios y control de tu caja</p>
          </div>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-4">
          <img
            src="/images/pets-hero.jpg"
            alt="Mascotas"
            onError={(e) => { e.currentTarget.style.display = 'none'; }}
            className="hidden xl:block h-24 w-auto object-contain mix-blend-multiply -my-5 select-none pointer-events-none rounded-xl"
          />

          <div className="hidden xl:flex items-center gap-1.5 text-blue-900/70 italic text-xs font-semibold">
            <span>Cuidamos a quienes amas</span>
            <Heart size={14} className="text-blue-500 fill-blue-500/20" />
          </div>

          {register ? (
            <div className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-emerald-50/95 border border-emerald-200/80 shadow-sm">
              <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                <Unlock size={17} />
              </div>
              <div className="leading-tight">
                <p className="text-xs font-bold text-emerald-900">Caja Abierta</p>
                <p className="text-[11px] text-emerald-700 font-medium">
                  Efectivo: Bs {Number(register.current_cash || 0).toFixed(2)}
                </p>
              </div>
              <button
                onClick={() => setCloseModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
              >
                <Lock size={13} /> Cerrar Caja
              </button>
            </div>
          ) : (
            <button
              onClick={() => setOpenModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-md shadow-amber-500/20 cursor-pointer transition-all"
            >
              <Lock size={15} /> Abrir Caja del Turno
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-blue-100">
        <button
          onClick={() => setTab('pos')}
          className={`inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
            tab === 'pos'
              ? 'border-blue-600 text-blue-700 bg-white/70 rounded-t-xl'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <ShoppingCart size={16} /> Punto de Venta
        </button>
        <button
          onClick={() => setTab('history')}
          className={`inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
            tab === 'history'
              ? 'border-blue-600 text-blue-700 bg-white/70 rounded-t-xl'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Clock size={16} /> Historial de Ventas ({salesData?.total ?? 0})
        </button>
      </div>

      {tab === 'pos' ? (
        <div className="grid lg:grid-cols-3 gap-5 items-start">
          {/* Catalog */}
          <div className="lg:col-span-2 vet-card p-5 space-y-4">
            <div className="flex flex-wrap gap-2.5">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={17} />
                <input
                  value={searchProd}
                  onChange={(e) => setSearchProd(e.target.value)}
                  placeholder="Buscar servicio, medicamento o producto..."
                  className="w-full pl-11 pr-4 py-2.5 rounded-full border border-blue-100 bg-slate-50/70 focus:bg-white text-sm outline-none focus:ring-4 focus:ring-blue-500/15 focus:border-blue-400 transition-all"
                />
              </div>
              <button
                onClick={() => setProductModal(true)}
                className="vet-btn-primary py-2.5 px-4 shrink-0"
              >
                <Plus size={16} /> Registrar Producto
              </button>
            </div>

            <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3.5 max-h-[540px] overflow-y-auto scrollbar-thin pr-1">
              {products.map((p) => {
                const isOutOfStock = Boolean(p.manages_stock) && Number(p.stock) <= 0;
                return (
                <button
                  key={p.id}
                  type="button"
                  disabled={isOutOfStock}
                  onClick={() => addToCart(p)}
                  className={`group text-left p-3.5 rounded-2xl border transition-all flex items-center gap-3 ${
                    isOutOfStock
                      ? 'border-rose-200 bg-slate-50/80 opacity-65 cursor-not-allowed'
                      : 'border-blue-100/90 bg-white hover:border-blue-400 hover:shadow-md cursor-pointer'
                  }`}
                >
                  <div className={`w-12 h-12 rounded-xl border flex items-center justify-center shrink-0 transition-transform ${
                    isOutOfStock ? 'bg-slate-100 border-slate-200' : 'bg-gradient-to-br from-slate-50 to-blue-50 border-blue-100/70 group-hover:scale-105'
                  }`}>
                    <ProductIcon product={p} />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <p className="font-bold text-xs sm:text-sm text-slate-800 line-clamp-2 leading-snug">{p.name}</p>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-block px-2.5 py-0.5 rounded-lg bg-blue-50 text-blue-700 font-extrabold text-xs">
                        Bs {Number(p.sale_price).toFixed(2)}
                      </span>
                      {p.manages_stock ? (
                        isOutOfStock ? (
                          <span className="px-2 py-0.5 rounded-full bg-rose-100 border border-rose-200 text-[10px] font-bold text-rose-700">
                            Agotado
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-[10px] font-semibold text-slate-500">
                            Stock: {Number(p.stock).toFixed(2)}
                          </span>
                        )
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-[10px] font-semibold text-indigo-600">
                          Servicio
                        </span>
                      )}
                    </div>
                  </div>
                </button>
                );
              })}
              {!products.length && (
                <p className="col-span-full text-center text-sm text-slate-400 py-12">
                  No hay productos o servicios creados.
                </p>
              )}
            </div>
          </div>

          {/* Ticket de Venta */}
          <div className="vet-card p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <h2 className="font-extrabold text-slate-900 flex items-center gap-2 text-base">
                <ShoppingCart size={18} className="text-blue-600" /> Ticket de Venta
              </h2>

              <div className="relative">
                <PawPrint size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-blue-500 pointer-events-none" />
                <select
                  value={clientId}
                  onChange={(e) => setClientId(e.target.value)}
                  className="vet-input pl-9 py-2.5 font-medium"
                >
                  <option value="">Cliente General (Sin registro)</option>
                  {clients.map((c) => <option key={c.id} value={c.id}>{c.first_name} {c.last_name}</option>)}
                </select>
              </div>

              <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-blue-50/80 border border-blue-100 text-xs text-blue-700 font-medium">
                <Info size={15} className="text-blue-600 shrink-0" />
                <span className="truncate">
                  {selectedClient
                    ? `Cliente: ${selectedClient.first_name} ${selectedClient.last_name}`
                    : 'Seleccione un cliente o ítem del catálogo'}
                </span>
              </div>

              <div className="divide-y divide-slate-100 max-h-52 overflow-y-auto scrollbar-thin">
                {cart.map((item, idx) => (
                  <div key={idx} className="py-2.5 flex items-center justify-between gap-2 text-sm">
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-slate-800 truncate text-xs">{item.name}</p>
                      <p className="text-[11px] text-slate-400">Bs {item.unit_price.toFixed(2)} c/u</p>
                    </div>
                    <input
                      type="number" min={1} max={item.manages_stock ? item.max_stock : undefined} value={item.quantity}
                      onChange={(e) => {
                        let q = Math.max(1, Number(e.target.value) || 1);
                        if (item.manages_stock && q > item.max_stock) {
                          q = item.max_stock;
                          toast.error(`Stock máximo disponible: ${item.max_stock}`);
                        }
                        setCart(cart.map((x, i) => i === idx ? { ...x, quantity: q } : x));
                      }}
                      className="w-12 px-1.5 py-1 rounded-lg border border-blue-100 text-center text-xs font-semibold"
                    />
                    <span className="font-bold text-slate-800 w-16 text-right text-xs">Bs {(item.quantity * item.unit_price).toFixed(2)}</span>
                    <button onClick={() => setCart(cart.filter((_, i) => i !== idx))} className="text-slate-400 hover:text-rose-500 cursor-pointer">
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="border-t border-slate-100 pt-3.5 space-y-3">
              <div className="flex justify-between text-sm text-slate-600">
                <span>Subtotal</span>
                <span className="font-bold text-slate-800">Bs {subtotal.toFixed(2)}</span>
              </div>
              <div className="flex items-center justify-between text-sm text-slate-600">
                <span>Descuento</span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={0}
                    value={discount}
                    onChange={(e) => setDiscount(e.target.value)}
                    className="w-20 px-2.5 py-1 rounded-xl border border-blue-100 text-right text-sm font-semibold focus:outline-none focus:border-blue-400"
                  />
                  <span className="text-xs font-semibold text-slate-400">Bs</span>
                </div>
              </div>

              <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-blue-50/80 border border-blue-100">
                <span className="inline-flex items-center gap-2 font-bold text-slate-800 text-sm">
                  <Calculator size={16} className="text-blue-600" /> Total
                </span>
                <span className="text-lg font-extrabold text-slate-900">Bs {total.toFixed(2)}</span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="relative">
                  <Banknote size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-blue-500 pointer-events-none" />
                  <select value={payMethod} onChange={(e) => setPayMethod(e.target.value)} className="vet-input pl-8 py-2 text-xs font-semibold">
                    <option value="cash">Efectivo</option>
                    <option value="qr">QR</option>
                  </select>
                </div>
                <input
                  type="number" step="0.01" placeholder={`Monto (${total.toFixed(2)})`}
                  value={paidAmount} onChange={(e) => setPaidAmount(e.target.value)}
                  className="vet-input py-2 text-xs font-semibold"
                />
              </div>

              <button
                onClick={handleCheckout}
                disabled={saleMut.isPending || !cart.length}
                className="vet-btn-primary w-full py-3"
              >
                <CreditCard size={17} /> {saleMut.isPending ? 'Procesando...' : 'Cobrar y Emitir'}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Resumen rápido del historial */}
          {(() => {
            const list = salesData?.data || [];
            const sumTotal = list.reduce((a, s) => a + Number(s.total || 0), 0);
            const sumCash  = list.filter(s => (s.payments?.[0]?.method || 'cash') === 'cash').reduce((a, s) => a + Number(s.paid || 0), 0);
            const sumQr    = list.filter(s => s.payments?.[0]?.method === 'qr').reduce((a, s) => a + Number(s.paid || 0), 0);
            return (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="vet-card p-4 flex items-center gap-3.5 bg-gradient-to-br from-emerald-50/70 to-white border-emerald-100">
                  <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0"><Receipt size={20} /></div>
                  <div>
                    <p className="text-xs font-semibold text-slate-500">Total en Página</p>
                    <p className="text-xl font-extrabold text-slate-900">Bs {sumTotal.toFixed(2)}</p>
                  </div>
                </div>
                <div className="vet-card p-4 flex items-center gap-3.5 bg-gradient-to-br from-blue-50/70 to-white border-blue-100">
                  <div className="w-11 h-11 rounded-2xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0"><Banknote size={20} /></div>
                  <div>
                    <p className="text-xs font-semibold text-slate-500">Cobrado en Efectivo</p>
                    <p className="text-xl font-extrabold text-slate-900">Bs {sumCash.toFixed(2)}</p>
                  </div>
                </div>
                <div className="vet-card p-4 flex items-center gap-3.5 bg-gradient-to-br from-purple-50/70 to-white border-purple-100">
                  <div className="w-11 h-11 rounded-2xl bg-purple-100 text-purple-700 flex items-center justify-center shrink-0"><QrCode size={20} /></div>
                  <div>
                    <p className="text-xs font-semibold text-slate-500">Cobrado por QR</p>
                    <p className="text-xl font-extrabold text-slate-900">Bs {sumQr.toFixed(2)}</p>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Buscador */}
          <div className="relative max-w-md">
            <Search size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={searchSales}
              onChange={(e) => setSearchSales(e.target.value)}
              placeholder="Buscar por N° comprobante o cliente..."
              className="w-full pl-11 pr-4 py-2.5 rounded-full border border-blue-100 bg-white focus:outline-none focus:ring-4 focus:ring-blue-500/15 focus:border-blue-400 text-sm shadow-2xs"
            />
          </div>

          <div className="vet-table-wrap overflow-x-auto">
            <table className="vet-table">
              <thead className="vet-thead">
                <tr>
                  <th className="px-5 py-3.5 text-left">Comprobante / Detalle</th>
                  <th className="px-4 py-3.5 text-left">Cliente</th>
                  <th className="px-4 py-3.5 text-left">Fecha</th>
                  <th className="px-4 py-3.5 text-left">Método</th>
                  <th className="px-4 py-3.5 text-right">Total</th>
                  <th className="px-4 py-3.5 text-left">Estado</th>
                  <th className="px-5 py-3.5 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="vet-tbody">
                {salesData?.data?.map((s) => {
                  const pst = PAY_STATUS_MAP[s.payment_status] || PAY_STATUS_MAP.paid;
                  const methodKey = s.payments?.[0]?.method || 'cash';
                  const pm = PAY_METHOD_MAP[methodKey] || PAY_METHOD_MAP.cash;
                  const PmIcon = pm.icon;
                  const firstItem = s.items?.[0]?.name || 'Venta';
                  const extraItems = Math.max(0, (s.items?.length || 0) - 1);
                  return (
                    <tr key={s.id} className="vet-tr">
                      <td className="px-5 py-3">
                        <p className="font-mono font-bold text-slate-900 text-xs">{s.invoice_number}</p>
                        <p className="text-[11px] text-slate-500 truncate max-w-[220px]">
                          {firstItem}{extraItems > 0 ? ` (+${extraItems} más)` : ''}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-xs font-bold shrink-0">
                            {s.client ? `${s.client.first_name?.[0] || ''}${s.client.last_name?.[0] || ''}` : 'CG'}
                          </div>
                          <span className="text-xs font-semibold text-slate-700">
                            {s.client ? `${s.client.first_name} ${s.client.last_name}` : 'Cliente General'}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                        {new Date(s.created_at).toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short' })}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-xs font-semibold ${pm.cls}`}>
                          <PmIcon size={11} /> {pm.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <p className="font-extrabold text-slate-900">Bs {Number(s.total).toFixed(2)}</p>
                        {Number(s.paid) !== Number(s.total) && (
                          <p className="text-[10px] text-slate-400">Pagado: Bs {Number(s.paid).toFixed(2)}</p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`px-2.5 py-0.5 rounded-full border text-xs font-semibold ${pst.cls}`}>
                          {pst.label}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => openPdfWithAuth(`/v1/pdf/sales/${s.id}/receipt`)}
                            title="Descargar PDF"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                          >
                            <FileDown size={13} /> PDF
                          </button>
                          {isAdmin && (
                            <button
                              onClick={() => openEditSale(s)}
                              title="Editar venta (Solo Admin)"
                              className="w-8 h-8 rounded-lg bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center shadow-2xs cursor-pointer"
                            >
                              <Edit size={14} />
                            </button>
                          )}
                          {canDeleteSale && (
                            <button
                              onClick={() => {
                                if (window.confirm(`¿Eliminar la venta ${s.invoice_number}? Se restaurará el stock de los productos.`)) {
                                  deleteSaleMut.mutate(s.id);
                                }
                              }}
                              title="Eliminar venta y restaurar stock"
                              className="w-8 h-8 rounded-lg bg-rose-500 hover:bg-rose-600 text-white flex items-center justify-center shadow-2xs cursor-pointer"
                            >
                              <Trash2 size={14} />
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
        </div>
      )}

      {/* Modal Editar Venta (Solo Admin) */}
      <Modal open={Boolean(editingSale)} onClose={() => setEditingSale(null)} title={`Editar Venta ${editingSale?.invoice_number || ''}`} size="lg">
        {editingSale && (() => {
          const editSub = editForm.items.reduce((acc, it) => acc + Number(it.quantity || 0) * Number(it.unit_price || 0), 0);
          const editTotal = Math.max(0, editSub - Number(editForm.discount || 0));
          return (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                updateSaleMut.mutate({
                  id: editingSale.id,
                  data: {
                    client_id: editForm.client_id || null,
                    discount: Number(editForm.discount || 0),
                    payment_method: editForm.payment_method,
                    paid: editForm.paid === '' ? editTotal : Number(editForm.paid),
                    notes: editForm.notes,
                    items: editForm.items,
                  },
                });
              }}
              className="space-y-4"
            >
              <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-gradient-to-r from-blue-50 via-indigo-50 to-purple-50 border border-blue-100">
                <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-sm shrink-0">
                  <Edit size={20} />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900">Edición de Comprobante (Administrador)</p>
                  <p className="text-xs text-slate-500">Al modificar cantidades o quitar ítems, el stock se ajusta automáticamente</p>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="vet-label">Cliente</label>
                  <select value={editForm.client_id} onChange={(e) => setEditForm({ ...editForm, client_id: e.target.value })} className="vet-input">
                    <option value="">Cliente General</option>
                    {clients.map((c) => <option key={c.id} value={c.id}>{c.first_name} {c.last_name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="vet-label">Método de Pago</label>
                  <select value={editForm.payment_method} onChange={(e) => setEditForm({ ...editForm, payment_method: e.target.value })} className="vet-input">
                    <option value="cash">Efectivo</option>
                    <option value="qr">QR</option>
                    <option value="card">Tarjeta</option>
                    <option value="transfer">Transferencia</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="vet-label">Ítems de la Venta</label>
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                  {editForm.items.map((it, idx) => (
                    <div key={idx} className="p-2.5 flex items-center gap-2 bg-white text-xs">
                      <span className="flex-1 font-semibold text-slate-800 truncate">{it.name}</span>
                      <input
                        type="number" min="0.01" step="0.01"
                        value={it.quantity}
                        onChange={(e) => {
                          const q = Math.max(0.01, Number(e.target.value) || 1);
                          setEditForm(f => ({ ...f, items: f.items.map((x, i) => i === idx ? { ...x, quantity: q } : x) }));
                        }}
                        className="w-16 px-2 py-1 rounded-lg border border-slate-200 text-center font-semibold"
                      />
                      <span className="text-slate-400">×</span>
                      <input
                        type="number" min="0" step="0.01"
                        value={it.unit_price}
                        onChange={(e) => {
                          const p = Math.max(0, Number(e.target.value) || 0);
                          setEditForm(f => ({ ...f, items: f.items.map((x, i) => i === idx ? { ...x, unit_price: p } : x) }));
                        }}
                        className="w-20 px-2 py-1 rounded-lg border border-slate-200 text-right font-semibold"
                      />
                      <span className="w-20 text-right font-bold text-slate-900">Bs {(it.quantity * it.unit_price).toFixed(2)}</span>
                      {editForm.items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setEditForm(f => ({ ...f, items: f.items.filter((_, i) => i !== idx) }))}
                          className="p-1 text-rose-500 hover:bg-rose-50 rounded"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="vet-label">Descuento (Bs)</label>
                  <input type="number" min="0" step="0.01" value={editForm.discount} onChange={(e) => setEditForm({ ...editForm, discount: e.target.value })} className="vet-input" />
                </div>
                <div>
                  <label className="vet-label">Monto Pagado (Bs)</label>
                  <input type="number" min="0" step="0.01" value={editForm.paid} onChange={(e) => setEditForm({ ...editForm, paid: e.target.value })} className="vet-input" />
                </div>
              </div>

              <div>
                <label className="vet-label">Notas</label>
                <input value={editForm.notes} onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })} className="vet-input" placeholder="Motivo de corrección..." />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
                <div className="text-xs text-slate-500">
                  Nuevo Total: <strong className="text-base text-slate-900 ml-1">Bs {editTotal.toFixed(2)}</strong>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setEditingSale(null)} className="vet-btn-secondary">Cancelar</button>
                  <button type="submit" disabled={updateSaleMut.isPending} className="vet-btn-primary">
                    <Save size={16} /> {updateSaleMut.isPending ? 'Guardando...' : 'Guardar Cambios'}
                  </button>
                </div>
              </div>
            </form>
          );
        })()}
      </Modal>

      <Modal open={openModal} onClose={() => setOpenModal(false)} title="Abrir Caja del Turno" size="sm">
        <form onSubmit={(e) => { e.preventDefault(); openCashMut.mutate({ opening_balance: Number(openingBalance), branch_id: branches[0]?.id }); }} className="space-y-4">
          <div>
            <label className="vet-label">Monto inicial en efectivo (Bs)</label>
            <input type="number" step="0.01" required value={openingBalance} onChange={(e) => setOpeningBalance(e.target.value)} className="vet-input" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpenModal(false)} className="vet-btn-secondary">Cancelar</button>
            <button type="submit" className="vet-btn-emerald">Abrir Caja</button>
          </div>
        </form>
      </Modal>

      <Modal open={closeModal} onClose={() => setCloseModal(false)} title="Cerrar Caja del Turno" size="sm">
        <form onSubmit={(e) => { e.preventDefault(); closeCashMut.mutate({ closing_balance: Number(closingBalance) }); }} className="space-y-4">
          <p className="text-sm text-slate-600">Efectivo esperado en sistema: <strong>Bs {Number(register?.current_cash || 0).toFixed(2)}</strong></p>
          <div>
            <label className="vet-label">Efectivo contado en caja (Bs)</label>
            <input type="number" step="0.01" required value={closingBalance} onChange={(e) => setClosingBalance(e.target.value)} className="vet-input" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCloseModal(false)} className="vet-btn-secondary">Cancelar</button>
            <button type="submit" className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold cursor-pointer">Cerrar Turno</button>
          </div>
        </form>
      </Modal>

      <Modal open={productModal} onClose={() => setProductModal(false)} title="Registrar Producto / Servicio en POS" size="sm">
        <form onSubmit={(e) => { e.preventDefault(); createProdMut.mutate(newProd); }} className="space-y-3">
          <div className="flex items-center gap-3 p-3 rounded-2xl bg-gradient-to-r from-emerald-50 via-teal-50 to-blue-50 border border-emerald-100">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-sm shrink-0">
              <ShoppingCart size={18} />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-900">Alta Rápida en Punto de Venta</p>
              <p className="text-[11px] text-slate-500">Se agregará al inventario y al POS al instante</p>
            </div>
          </div>
          <div>
            <label className="vet-label">Nombre *</label>
            <input required value={newProd.name} onChange={(e) => setNewProd({ ...newProd, name: e.target.value })} placeholder="Collar antipulgas, Consulta..." className="vet-input" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="vet-label">Tipo *</label>
              <select value={newProd.type} onChange={(e) => setNewProd({ ...newProd, type: e.target.value, manages_stock: e.target.value !== 'service' })} className="vet-input">
                <option value="product">Producto</option>
                <option value="medication">Medicamento</option>
                <option value="service">Servicio</option>
              </select>
            </div>
            <div>
              <label className="vet-label">SKU</label>
              <input value={newProd.sku} onChange={(e) => setNewProd({ ...newProd, sku: e.target.value })} className="vet-input" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="vet-label">Precio Venta (Bs) *</label>
              <input type="number" step="0.01" required value={newProd.sale_price} onChange={(e) => setNewProd({ ...newProd, sale_price: e.target.value })} className="vet-input" />
            </div>
            {newProd.manages_stock && (
              <div>
                <label className="vet-label">Stock Inicial</label>
                <input type="number" step="0.01" value={newProd.stock} onChange={(e) => setNewProd({ ...newProd, stock: e.target.value })} className="vet-input" />
              </div>
            )}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setProductModal(false)} className="vet-btn-secondary">Cancelar</button>
            <button type="submit" disabled={createProdMut.isPending} className="vet-btn-primary">
              {createProdMut.isPending ? 'Guardando...' : 'Guardar y Agregar'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
