<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<style>
  body { font-family: DejaVu Sans, sans-serif; font-size: 11px; color: #1e293b; margin: 20px; }
  .header { border-bottom: 2px solid #2563eb; padding-bottom: 10px; margin-bottom: 16px; }
  .clinic { font-size: 18px; font-weight: bold; color: #1e40af; }
  .box { background: #f8fafc; border: 1px solid #e2e8f0; padding: 10px; margin-bottom: 14px; border-radius: 4px; }
  h2 { font-size: 13px; color: #1e40af; border-bottom: 1px solid #cbd5e1; padding-bottom: 3px; margin: 14px 0 8px; }
  .item { border: 1px solid #e2e8f0; padding: 8px 10px; margin-bottom: 8px; border-radius: 4px; }
  table { width: 100%; border-collapse: collapse; margin-top: 6px; }
  th, td { border: 1px solid #e2e8f0; padding: 5px; text-align: left; font-size: 10.5px; }
  th { background: #f1f5f9; }
</style>
</head>
<body>
  <div class="header">
    <div class="clinic">{{ $pet->tenant->name ?? 'Clínica Veterinaria' }}</div>
    <div>HISTORIA CLÍNICA DE PACIENTE · Emitido: {{ now()->format('d/m/Y H:i') }}</div>
  </div>

  <div class="box">
    <strong>Mascota:</strong> {{ $pet->name }} ({{ $pet->species->name ?? '' }} / {{ $pet->breed->name ?? 'Mestizo' }})<br>
    <strong>Sexo:</strong> {{ $pet->sex }} · <strong>Peso actual:</strong> {{ $pet->weight ?? '—' }} kg · <strong>Microchip:</strong> {{ $pet->microchip ?? '—' }}<br>
    <strong>Propietario(s):</strong> {{ $pet->owners->map(fn($o) => $o->first_name.' '.$o->last_name)->join(', ') }}<br>
    @if($pet->allergies) <strong>Alergias:</strong> {{ $pet->allergies }}<br> @endif
    @if($pet->chronic_conditions) <strong>Condiciones crónicas:</strong> {{ $pet->chronic_conditions }} @endif
  </div>

  <h2>Consultas Médicas ({{ $pet->consultations->count() }})</h2>
  @foreach($pet->consultations->sortByDesc('consultation_date') as $c)
    <div class="item">
      <strong>{{ $c->consultation_date->format('d/m/Y H:i') }}</strong> — Dr(a). {{ $c->veterinarian->name ?? '' }}<br>
      <strong>Motivo:</strong> {{ $c->reason }}<br>
      @if($c->temperature || $c->weight || $c->heart_rate)
        <strong>Signos:</strong> Temp: {{ $c->temperature ?? '—' }}°C | Peso: {{ $c->weight ?? '—' }} kg | FC: {{ $c->heart_rate ?? '—' }} lpm | FR: {{ $c->respiratory_rate ?? '—' }} rpm<br>
      @endif
      @if($c->definitive_diagnosis || $c->presumptive_diagnosis)
        <strong>Diagnóstico:</strong> {{ $c->definitive_diagnosis ?: $c->presumptive_diagnosis }}<br>
      @endif
      @if($c->treatment) <strong>Tratamiento:</strong> {{ $c->treatment }} @endif
    </div>
  @endforeach

  <h2>Carnet de Vacunación ({{ $pet->vaccinations->count() }})</h2>
  <table>
    <thead><tr><th>Vacuna</th><th>Fecha</th><th>Próxima Dosis</th><th>Lote</th><th>Veterinario</th></tr></thead>
    <tbody>
      @forelse($pet->vaccinations as $v)
        <tr>
          <td>{{ $v->vaccine_name }}</td>
          <td>{{ $v->applied_date->format('d/m/Y') }}</td>
          <td>{{ $v->next_dose_date?->format('d/m/Y') ?? '—' }}</td>
          <td>{{ $v->batch_number ?? '—' }}</td>
          <td>{{ $v->veterinarian->name ?? '' }}</td>
        </tr>
      @empty
        <tr><td colspan="5">Sin vacunas registradas.</td></tr>
      @endforelse
    </tbody>
  </table>
</body>
</html>
