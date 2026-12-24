// ============================================================
// COMO USAR O SISTEMA DE FEEDBACK — exemplos práticos
// ============================================================

// 1. SETUP: envolva o <App /> no main.jsx (ou index.jsx)
// --------------------------------------------------------
// import AppProviders from './context/AppProviders';
//
// ReactDOM.createRoot(document.getElementById('root')).render(
//   <React.StrictMode>
//     <AppProviders>
//       <BrowserRouter>
//         <App />
//       </BrowserRouter>
//     </AppProviders>
//   </React.StrictMode>
// );

// 2. IMPORT DO CSS: uma vez só, no App.jsx ou main.jsx
// --------------------------------------------------------
// import './feedback/feedback.css';


// ============================================================
// TOAST — notificações rápidas, somem sozinhas
// ============================================================

import { useToast } from './context/ToastContext';

function ExemploToast() {
  const toast = useToast();

  // Sucesso (ex: cadastro concluído)
  const handleCadastro = async () => {
    await salvarDados();
    toast.success({
      title: 'Cadastro realizado!',
      message: 'Bem-vindo à plataforma. Explore os eventos ao redor.',
    });
  };

  // Erro (ex: falha na requisição)
  const handleErroLogin = () => {
    toast.error({
      title: 'Credenciais inválidas',
      message: 'Verifique seu e-mail e senha e tente novamente.',
    });
  };

  // Aviso (ex: campos faltando)
  const handleValidacao = () => {
    toast.warning({
      title: 'Campos incompletos',
      message: 'Preencha todos os campos obrigatórios antes de continuar.',
    });
  };

  // Info (ex: e-mail de confirmação enviado)
  const handleInfo = () => {
    toast.info({
      title: 'Confirme seu e-mail',
      message: 'Enviamos um link de confirmação para o seu endereço.',
      duration: 6000, // sobrescreve a duração padrão (4000ms)
    });
  };

  // Fechar manualmente (caso raro, mas disponível)
  const handleFechamento = () => {
    const id = toast.info({ title: 'Salvando...', duration: 0 }); // duration: 0 = não some
    setTimeout(() => toast.dismiss(id), 3000); // fecha após 3s manualmente
  };
}


// ============================================================
// MODAL — confirmações críticas e feedback bloqueante
// ============================================================

import { useModal } from './context/ModalContext';

function ExemploModal() {
  const modal = useModal();

  // Modal de sucesso simples (só botão "OK")
  const handleSucessoEvento = () => {
    modal.show({
      type: 'success',
      title: 'Evento publicado!',
      message: 'Seu evento já está visível para todos os usuários da plataforma.',
      confirmLabel: 'Ótimo!',
    });
  };

  // Modal de erro simples
  const handleErroPagamento = () => {
    modal.show({
      type: 'error',
      title: 'Falha no pagamento',
      message: 'Não foi possível processar o pagamento. Verifique os dados do cartão.',
    });
  };

  // Modal de confirmação com retorno assíncrono (o mais poderoso)
  const handleDeletarEvento = async () => {
    const confirmado = await modal.confirm({
      type: 'warning',
      title: 'Deletar evento?',
      message: 'Esta ação não pode ser desfeita. O evento será removido permanentemente.',
      confirmLabel: 'Sim, deletar',
      cancelLabel: 'Cancelar',
    });

    if (confirmado) {
      await deletarEvento();
      toast.success({ title: 'Evento deletado.', message: 'O evento foi removido com sucesso.' });
    }
  };

  // Modal de confirmação de saída
  const handleLogout = async () => {
    const confirmado = await modal.confirm({
      type: 'warning',
      title: 'Sair da conta?',
      message: 'Você precisará fazer login novamente para acessar sua conta.',
      confirmLabel: 'Sair',
      cancelLabel: 'Ficar',
    });

    if (confirmado) {
      localStorage.removeItem('token');
      navigate('/');
    }
  };
}
