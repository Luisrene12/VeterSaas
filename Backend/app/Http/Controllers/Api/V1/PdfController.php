<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Consultation;
use App\Models\Pet;
use App\Models\Sale;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;

class PdfController extends Controller
{
    public function prescription(Request $request, int $consultationId)
    {
        $consultation = Consultation::where('tenant_id', $request->user()->tenant_id)
            ->with(['tenant', 'pet.species', 'pet.breed', 'client', 'veterinarian', 'prescriptions'])
            ->findOrFail($consultationId);

        $pdf = Pdf::loadView('pdf.prescription', ['c' => $consultation]);
        return $pdf->stream("receta-{$consultation->pet->name}-{$consultation->id}.pdf");
    }

    public function medicalHistory(Request $request, int $petId)
    {
        $pet = Pet::where('tenant_id', $request->user()->tenant_id)
            ->with([
                'tenant', 'species', 'breed', 'owners',
                'consultations.veterinarian', 'consultations.prescriptions',
                'vaccinations.veterinarian',
            ])
            ->findOrFail($petId);

        $pdf = Pdf::loadView('pdf.medical_history', ['pet' => $pet]);
        return $pdf->stream("historia-clinica-{$pet->name}.pdf");
    }

    public function receipt(Request $request, int $saleId)
    {
        $sale = Sale::where('tenant_id', $request->user()->tenant_id)
            ->with(['tenant', 'client', 'pet', 'items', 'payments'])
            ->findOrFail($saleId);

        $pdf = Pdf::loadView('pdf.receipt', ['sale' => $sale]);
        return $pdf->stream("comprobante-{$sale->invoice_number}.pdf");
    }
}
