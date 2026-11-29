<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<style>
  body { font-family: DejaVu Sans, sans-serif; font-size: 11.5px; color: #1e293b; margin: 20px; }
  .header { border-bottom: 2px solid #2563eb; padding-bottom: 10px; margin-bottom: 14px; }
  .clinic { font-size: 18px; font-weight: bold; color: #1e40af; }
  table { width: 100%; border-collapse: collapse; margin-top: 10px; }
  th, td { border-bottom: 1px solid #e2e8f0; padding: 6px; text-align: left; }
  th { background: #f8fafc; font-size: 11px; }
  .right { text-align: right; }
  .totals { margin-top: 14px; width: 240px; margin-left: auto; }
  .totals td { border: none; padding: 3px 6px; }
  .grand { font-size: 14px; font-weight: bold; color: #0f172a; border-top: 1px solid #94a3b8; }
</style>
</head>
<body>
  <div class="header">
    <div class="clinic">{{ $sale->tenant->name ?? 'Clínica Veterinaria' }}</div>
    <div>COMPROBANTE #{{ $sale->invoice_number }} · Fecha: {{ $sale->created_at->format('d/m/Y H:i') }}</div>
  </div>
  <p>
    <strong>Cliente:</strong> {{ $sale->client ? $sale->client->first_name.' '.$sale->client->last_name : 'Cliente General' }}
    @if($sale->client?->document_number) · <strong>Doc:</strong> {{ $sale->client->document_number }} @endif
  </p>

  <table>
    <thead>
      <tr><th>Detalle</th><th class="right">Cant.</th><th class="right">P. Unit</th><th class="right">Subtotal</th></tr>
    </thead>
    <tbody>
      @foreach($sale->items as $item)
        <tr>
          <td>{{ $item->name }}</td>
          <td class="right">{{ number_format($item->quantity, 2) }}</td>
          <td class="right">{{ number_format($item->unit_price, 2) }}</td>
          <td class="right">{{ number_format($item->total, 2) }}</td>
        </tr>
      @endforeach
    </tbody>
  </table>

  <table class="totals">
    <tr><td>Subtotal:</td><td class="right">{{ $sale->tenant->currency ?? 'BOB' }} {{ number_format($sale->subtotal, 2) }}</td></tr>
    @if($sale->discount > 0)
      <tr><td>Descuento:</td><td class="right">- {{ number_format($sale->discount, 2) }}</td></tr>
    @endif
    <tr class="grand"><td>Total:</td><td class="right">{{ $sale->tenant->currency ?? 'BOB' }} {{ number_format($sale->total, 2) }}</td></tr>
    <tr><td>Pagado:</td><td class="right">{{ number_format($sale->paid, 2) }}</td></tr>
    <tr><td>Estado:</td><td class="right">{{ strtoupper($sale->payment_status) }}</td></tr>
  </table>
</body>
</html>
