<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <title>Nova mensagem de contato — CenaViva</title>
</head>
<body style="font-family: Arial, Helvetica, sans-serif; color: #1e293b; background: #f8fafc; padding: 24px; margin: 0;">
  <div style="max-width: 600px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 28px;">
    <h2 style="margin: 0 0 16px; color: #ff6b35;">Nova mensagem de contato — CenaViva</h2>
    <p style="margin: 0 0 8px;"><strong>Nome:</strong> {{ $senderName }}</p>
    <p style="margin: 0 0 8px;"><strong>E-mail:</strong> {{ $senderEmail }}</p>
    @if(!empty($company))
      <p style="margin: 0 0 8px;"><strong>Espaço ou coletivo:</strong> {{ $company }}</p>
    @endif
    <p style="margin: 0 0 16px;"><strong>Assunto:</strong> {{ $subjectLine }}</p>
    <div style="border-top: 1px solid #e2e8f0; padding-top: 16px; white-space: pre-wrap; line-height: 1.6;">{{ $messageBody }}</div>
  </div>
</body>
</html>
