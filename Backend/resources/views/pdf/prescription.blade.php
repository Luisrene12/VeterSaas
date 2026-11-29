<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<style>
  body { font-family: DejaVu Sans, sans-serif; font-size: 12px; color: #1e293b; margin: 24px; }
  .header { border-bottom: 2px solid #2563eb; padding-bottom: 12px; margin-bottom: 18px; }
  .clinic { font-size: 20px; font-weight: bold; color: #1e40af; }
  .meta { font-size: 11px; color: #64748b; }
  .box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 10px 14px; margin-bottom: 16px; }
  .grid { width: 100%; border-collapse: collapse; }
  .grid td { padding: 3px 6px; font-size: 11.5px; }
  h2 { font-size: 14px; color: #1e40af; margin: 14px 0 8px; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; }
  .med { border: 1px solid #cbd5e1; border-left: 4px solid #2563eb; padding: 8px 12px; margin-bottom: 10px; border-radius: 4px; }
  .med-name { font-size: 13px; font-weight: bold; color: #0f172a; }
  .med-details { font-size: 11px; color: #475569; margin-top: 3px; }
  .footer { margin-top: 40px; border-top: 1px solid #cbd5e1; padding-top: 10px; text-align: right; font-size: 11px; color: #475569; }
</style>
</head>
<body>
  <div class="header">
    <div class="clinic">{{ $c->tenant->name ?? 'Clínica Veterinaria' }}</div>
    <div class="meta">RECETA MÉDICA VETERINARIA · Fecha: {{ $c->consultation_date->format('d/m/Y H:i') }} · Consulta #{{ $c->id }}</div>
  </div>

  <div class="box">
    <table class="grid">
      <tr>
        <td><strong>Paciente:</strong> {{ $c->pet->name }}</td>
        <td><strong>Especie/Raza:</strong> {{ $c->pet->species->name ?? '' }} {{ $c->pet->breed->name ?? '' }}</td>
      </tr>
      <tr>
        <td><strong>Propietario:</strong> {{ $c->client->first_name }} {{ $c->client->last_name }}</td>
        <td><strong>Peso:</strong> {{ $c->weight ?? $c->pet->weight ?? '—' }} kg</td>
      </tr>
    </table>
  </div>

  @if($c->definitive_diagnosis || $c->presumptive_diagnosis)
    <p><strong>Diagnóstico:</strong> {{ $c->definitive_diagnosis ?: $c->presumptive_diagnosis }}</p>
  @endif

  <h2>Prescripción / Medicamentos</h2>
  @forelse($c->prescriptions as $rx)
    <div class="med">
      <div class="med-name">{{ $rx->medication_name }}</div>
      <div class="med-details">
        @if($rx->dose) <strong>Dosis:</strong> {{ $rx->dose }} · @endif
        @if($rx->frequency) <strong>Frecuencia:</strong> {{ $rx->frequency }} · @endif
        @if($rx->duration) <strong>Duración:</strong> {{ $rx->duration }} @endif
      </div>
      @if($rx->instructions)
        <div class="med-details"><em>Indicaciones: {{ $rx->instructions }}</em></div>
      @endif
    </div>
  @empty
    <p>Sin medicamentos recetados.</p>
  @endforelse

  @if($c->treatment)
    <h2>Indicaciones Generales</h2>
    <p>{{ $c->treatment }}</p>
  @endif

  <div class="footer">
    <strong>Atendido por:</strong> {{ $c->veterinarian->name ?? 'Médico Veterinario' }}<br>
    Firma y Sello
  </div>
</body>
</html>
