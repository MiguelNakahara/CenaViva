<?php

namespace App\Http\Controllers;

use App\Mail\ContactMessageMail;
use App\Models\SiteSetting;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

class ContactController extends Controller
{
    public function send(Request $request)
    {
        $validated = $request->validate([
            'name' => 'required|string|min:2|max:150',
            'email' => 'required|email|max:255',
            'company' => 'nullable|string|max:150',
            'subject' => 'nullable|string|max:120',
            'message' => 'required|string|min:5|max:4000',
        ], [
            'name.required' => 'Informe seu nome.',
            'name.min' => 'O nome deve ter pelo menos 2 caracteres.',
            'email.required' => 'Informe seu e-mail.',
            'email.email' => 'Informe um endereço de e-mail válido.',
            'message.required' => 'Escreva sua mensagem antes de enviar.',
            'message.min' => 'A mensagem deve ter pelo menos 5 caracteres.',
            'message.max' => 'A mensagem deve ter no máximo 4.000 caracteres.',
        ]);

        $destination = SiteSetting::query()
            ->where('key', 'contact_email')
            ->value('value');

        $destination = trim((string) ($destination ?: config('mail.from.address')));

        if (!filter_var($destination, FILTER_VALIDATE_EMAIL)) {
            Log::error('E-mail de destino de contato inválido ou não configurado.', [
                'destination' => $destination,
            ]);

            return response()->json([
                'message' => 'O canal de contato por e-mail não está configurado no momento.',
            ], 500);
        }

        $subjectLine = trim((string) ($validated['subject'] ?? '')) ?: 'Contato';
        $company = trim((string) ($validated['company'] ?? '')) ?: null;

        try {
            Mail::to($destination)->send(new ContactMessageMail(
                senderName: trim($validated['name']),
                senderEmail: trim($validated['email']),
                company: $company,
                subjectLine: $subjectLine,
                messageBody: trim($validated['message']),
            ));
        } catch (\Throwable $e) {
            Log::error('Falha ao enviar e-mail de contato.', [
                'error' => $e->getMessage(),
                'sender' => $validated['email'],
            ]);

            return response()->json([
                'message' => 'Não foi possível enviar sua mensagem agora. Tente novamente mais tarde ou use um dos e-mails ao lado.',
            ], 500);
        }

        return response()->json([
            'message' => 'Mensagem enviada com sucesso! Retornaremos em breve pelo e-mail informado.',
        ], 200);
    }
}
