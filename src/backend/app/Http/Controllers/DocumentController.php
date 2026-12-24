<?php

namespace App\Http\Controllers;

use App\Models\Document;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class DocumentController extends Controller
{
    /**
     * Serve documentos publicados no portfólio (currículos e clippings) a partir
     * do disco privado controlado, permitindo visualização por visitantes e
     * contratantes sem expor a pasta no disco público e com bloqueio de indexação.
     */
    public function show(Request $request, int $id)
    {
        $document = Document::find($id);
        if (!$document || !$document->path) {
            return response()->json([
                'message' => 'Documento não encontrado.',
            ], 404);
        }

        $disk = null;
        if (Storage::disk('local')->exists($document->path)) {
            $disk = 'local';
        } elseif (Storage::disk('public')->exists($document->path)) {
            // Compatibilidade com documentos antigos enviados antes da migração para disco privado
            $disk = 'public';
        }

        if (!$disk) {
            return response()->json([
                'message' => 'Arquivo do documento não encontrado.',
            ], 404);
        }

        $filename = basename($document->path);
        $mimeType = Storage::disk($disk)->mimeType($document->path) ?: 'application/octet-stream';

        return Storage::disk($disk)->response($document->path, $filename, [
            'Content-Type' => $mimeType,
            'Content-Disposition' => 'inline; filename="' . addslashes($filename) . '"',
            'X-Content-Type-Options' => 'nosniff',
            'X-Robots-Tag' => 'noindex, nofollow',
        ]);
    }
}
