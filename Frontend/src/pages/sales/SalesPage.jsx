import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { salesApi, cashApi, productsApi, clientsApi, settingsApi, openPdfWithAuth } from '../../api';
import Modal from '../../components/ui/Modal';
import toast from 'react-hot-toast';
import {
  ShoppingCart, Plus, Trash2, FileDown, Lock, Unlock, Search,
  CreditCard, Clock, Package, Pill, Stethoscope, Syringe, PawPrint,
  Info, Calculator, Banknote, Heart
} from 'lucide-react';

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
  const [tab, setTab] = useState('pos');
  const [searchProd, setSearchProd] = useState('');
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
  const { data: salesData } = useQuery({ queryKey: ['sales'], queryFn: () => salesApi.list().then(r => r.data) });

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

  const addToCart = (p) => {
    setCart((prev) => {
      const idx = prev.findIndex((x) => x.product_id === p.id);
      if (idx >= 0) {
        return prev.map((x, i) => i === idx ? { ...x, quantity: x.quantity + 1 } : x);
      }
      return [...prev, { product_id: p.id, name: p.name, type: p.type, quantity: 1, unit_price: Number(p.sale_price), discount: 0 }];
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
              {products.map((p) => (
                <button
                  key={p.id}
                  onClick={() => addToCart(p)}
                  className="group text-left p-3.5 rounded-2xl border border-blue-100/90 bg-white hover:border-blue-400 hover:shadow-md transition-all flex items-center gap-3 cursor-pointer"
                >
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-slate-50 to-blue-50 border border-blue-100/70 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                    <ProductIcon product={p} />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <p className="font-bold text-xs sm:text-sm text-slate-800 line-clamp-2 leading-snug">{p.name}</p>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-block px-2.5 py-0.5 rounded-lg bg-blue-50 text-blue-700 font-extrabold text-xs">
                        Bs {Number(p.sale_price).toFixed(2)}
                      </span>
                      {p.manages_stock ? (
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-[10px] font-semibold text-slate-500">
                          Stock: {Number(p.stock).toFixed(2)}
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-[10px] font-semibold text-indigo-600">
                          Servicio
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              ))}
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
                      type="number" min={1} value={item.quantity}
                      onChange={(e) => setCart(cart.map((x, i) => i === idx ? { ...x, quantity: Math.max(1, Number(e.target.value)) } : x))}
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
        <div className="vet-table-wrap overflow-x-auto">
          <table className="vet-table">
            <thead className="vet-thead">
              <tr>
                <th className="px-4 py-3.5 text-left">Comprobante</th>
                <th className="px-4 py-3.5 text-left">Cliente</th>
                <th className="px-4 py-3.5 text-left">Fecha</th>
                <th className="px-4 py-3.5 text-right">Total</th>
                <th className="px-4 py-3.5 text-right">Pagado</th>
                <th className="px-4 py-3.5 text-left">Estado</th>
                <th className="px-4 py-3.5 text-right">PDF</th>
              </tr>
            </thead>
            <tbody className="vet-tbody">
              {salesData?.data?.map((s) => (
                <tr key={s.id} className="vet-tr">
                  <td className="px-4 py-3 font-mono font-semibold text-slate-800">{s.invoice_number}</td>
                  <td className="px-4 py-3 text-slate-600">{s.client ? `${s.client.first_name} ${s.client.last_name}` : 'Cliente General'}</td>
                  <td className="px-4 py-3 text-slate-500">{new Date(s.created_at).toLocaleString('es-BO')}</td>
                  <td className="px-4 py-3 text-right font-semibold">Bs {Number(s.total).toFixed(2)}</td>
                  <td className="px-4 py-3 text-right text-slate-600">Bs {Number(s.paid).toFixed(2)}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${s.payment_status === 'paid' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                      {s.payment_status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button onClick={() => openPdfWithAuth(`/v1/pdf/sales/${s.id}/receipt`)} className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline cursor-pointer">
                      <FileDown size={14} /> PDF
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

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
