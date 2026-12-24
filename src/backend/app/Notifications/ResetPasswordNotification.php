<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class ResetPasswordNotification extends Notification
{
    use Queueable;

    public function __construct(public readonly string $token)
    {
    }

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $frontendUrl = rtrim((string) config('app.frontend_url', 'http://localhost:5173'), '/');
        $email = urlencode((string) $notifiable->getEmailForPasswordReset());
        $resetUrl = "{$frontendUrl}/reset-password?token={$this->token}&email={$email}";
        $expireMinutes = (int) config('auth.passwords.users.expire', 60);

        return (new MailMessage)
            ->subject('Redefinição de senha — CenaViva')
            ->greeting('Olá, ' . ($notifiable->name ?: 'usuário') . '!')
            ->line('Recebemos uma solicitação para redefinir a senha da sua conta no CenaViva.')
            ->action('Redefinir minha senha', $resetUrl)
            ->line("Este link é válido por {$expireMinutes} minutos e só pode ser utilizado uma vez.")
            ->line('Se você não solicitou a redefinição, ignore este e-mail — sua senha permanecerá a mesma.');
    }
}
