<?php

namespace App\Http\Controllers;

use App\Enums\UserStatus;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;

class PasswordResetController extends Controller
{
    /**
     * Solicita o envio de link de redefinição de senha.
     * Sempre retorna mensagem genérica (200) para evitar enumeração de contas (LGPD).
     */
    public function forgot(Request $request)
    {
        $validated = $request->validate([
            'email' => 'required|email|max:255',
        ], [
            'email.required' => 'Informe seu endereço de e-mail.',
            'email.email' => 'Informe um endereço de e-mail válido.',
        ]);

        $email = mb_strtolower(trim($validated['email']));
        $user = User::where('email', $email)->first();

        if ($user && $user->status === UserStatus::ACTIVE) {
            Password::broker()->sendResetLink(['email' => $email]);
        }

        return response()->json([
            'message' => 'Se existir uma conta ativa com este e-mail, enviaremos um link para redefinição de senha em alguns instantes.',
        ], 200);
    }

    /**
     * Redefine a senha utilizando token válido enviado por e-mail.
     * Revoga todos os tokens Sanctum ativos após a troca.
     */
    public function reset(Request $request)
    {
        $validated = $request->validate([
            'token' => 'required|string',
            'email' => 'required|email|max:255',
            'password' => 'required|string|min:8|max:128|confirmed',
        ], [
            'token.required' => 'Token de redefinição ausente ou inválido.',
            'email.required' => 'Informe seu endereço de e-mail.',
            'email.email' => 'Informe um endereço de e-mail válido.',
            'password.required' => 'Informe a nova senha.',
            'password.min' => 'A nova senha deve ter pelo menos 8 caracteres.',
            'password.confirmed' => 'A confirmação de senha não coincide.',
        ]);

        $email = mb_strtolower(trim($validated['email']));

        $status = Password::broker()->reset(
            [
                'email' => $email,
                'token' => $validated['token'],
                'password' => $validated['password'],
                'password_confirmation' => $request->input('password_confirmation'),
            ],
            function (User $user, string $password) {
                $user->forceFill([
                    'password' => Hash::make($password),
                    'remember_token' => Str::random(60),
                ])->save();

                // Revoga todas as sessões ativas em outros dispositivos por segurança
                $user->tokens()->delete();
            }
        );

        if ($status !== Password::PASSWORD_RESET) {
            $message = match ($status) {
                Password::INVALID_TOKEN => 'Este link de redefinição é inválido ou expirou. Solicite um novo.',
                Password::INVALID_USER => 'Não foi possível concluir a redefinição. Solicite um novo link.',
                default => 'Não foi possível redefinir a senha. Tente novamente.',
            };

            return response()->json([
                'message' => $message,
            ], 422);
        }

        return response()->json([
            'message' => 'Senha redefinida com sucesso! Você já pode fazer login com sua nova senha.',
        ], 200);
    }
}
