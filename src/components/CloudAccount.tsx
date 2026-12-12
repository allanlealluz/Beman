import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Cloud,
  CloudOff,
  Lock,
  LogIn,
  LogOut,
  Mail,
  RefreshCw,
  UserRound,
} from 'lucide-react';
import { useToast } from './Toast';
import { useCloudStore, type CloudStatus } from '../store/useCloudStore';

function statusLabel(status: CloudStatus): string {
  if (status === 'syncing') return 'Sincronizando';
  if (status === 'synced') return 'Sincronizado';
  if (status === 'error') return 'Erro';
  if (status === 'loading') return 'Conectando';
  if (status === 'signed_out') return 'Sem conta';
  return 'Desativado';
}

function statusTone(status: CloudStatus): string {
  if (status === 'synced') return 'is-active';
  if (status === 'error') return 'is-danger';
  return 'is-muted';
}

function formatTime(timestamp: number | null): string {
  if (!timestamp) return 'ainda não sincronizado';
  return new Date(timestamp).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function SignedOutForm() {
  const signIn = useCloudStore((state) => state.signIn);
  const signUp = useCloudStore((state) => state.signUp);
  const signInWithGoogle = useCloudStore((state) => state.signInWithGoogle);
  const googleEnabled = useCloudStore((state) => state.googleEnabled);
  const { pushToast } = useToast();

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const canSubmit =
    !busy && email.trim().length > 3 && password.length >= 6;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;

    setBusy(true);
    try {
      const result =
        mode === 'signin'
          ? await signIn(email, password)
          : await signUp(email, password);

      if (!result.ok) {
        pushToast(result.message ?? 'Não foi possível entrar.', 'error');
        return;
      }

      pushToast(
        result.message ?? 'Tudo certo. Seus dados vão sincronizar.',
        'success',
      );
      if (result.needsConfirmation) setPassword('');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    setBusy(true);
    try {
      const result = await signInWithGoogle();
      if (!result.ok) {
        pushToast(result.message ?? 'Falha no login com Google.', 'error');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="form-grid cloud-form" onSubmit={handleSubmit}>
      <label className="field field-span">
        <span className="field-label">E-mail</span>
        <input
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="voce@exemplo.com"
          autoComplete="email"
          required
        />
      </label>

      <label className="field field-span">
        <span className="field-label">Senha</span>
        <input
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="Mínimo de 6 caracteres"
          autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
          minLength={6}
          required
        />
      </label>

      <div className="panel-actions field-span cloud-form-actions">
        <button type="submit" className="button button-primary" disabled={!canSubmit}>
          {busy ? <RefreshCw size={15} className="spin" aria-hidden /> : <LogIn size={15} aria-hidden />}
          {mode === 'signin' ? 'Entrar' : 'Criar conta'}
        </button>

        {googleEnabled ? (
          <button
            type="button"
            className="button button-ghost"
            onClick={() => void handleGoogle()}
            disabled={busy}
          >
            <UserRound size={15} aria-hidden />
            Continuar com Google
          </button>
        ) : null}
      </div>

      <p className="panel-hint field-span">
        {mode === 'signin' ? (
          <>
            Ainda não tem conta?{' '}
            <button
              type="button"
              className="text-button"
              onClick={() => setMode('signup')}
            >
              Criar uma agora
            </button>
          </>
        ) : (
          <>
            Já tem conta?{' '}
            <button
              type="button"
              className="text-button"
              onClick={() => setMode('signin')}
            >
              Entrar
            </button>
          </>
        )}
      </p>

      <p className="panel-hint field-span">
        Ao entrar, os dados deste navegador são enviados para a sua conta. O
        e-mail e a senha ficam no Supabase; o app nunca guarda a senha.
      </p>
    </form>
  );
}

function SignedInAccount() {
  const user = useCloudStore((state) => state.user);
  const status = useCloudStore((state) => state.status);
  const error = useCloudStore((state) => state.error);
  const lastSyncedAt = useCloudStore((state) => state.lastSyncedAt);
  const syncNow = useCloudStore((state) => state.syncNow);
  const signOut = useCloudStore((state) => state.signOut);
  const { pushToast } = useToast();

  const busy = status === 'syncing' || status === 'loading';

  return (
    <div className="cloud-account">
      <p className="cloud-account-email">
        <Mail size={15} aria-hidden /> {user?.email ?? 'Conta conectada'}
      </p>
      <p className="panel-sub">
        Última sincronização: {formatTime(lastSyncedAt)}. Os dados continuam
        disponíveis offline neste navegador.
      </p>

      {error ? (
        <p className="form-error">
          <AlertTriangle size={14} aria-hidden /> {error}
        </p>
      ) : null}

      <div className="panel-actions panel-actions-wrap">
        <button
          type="button"
          className="button button-ghost"
          onClick={() => {
            void syncNow().then((started) => {
              if (!started) {
                pushToast('Uma sincronização já está em andamento.', 'info');
                return;
              }

              const result = useCloudStore.getState();
              pushToast(
                result.error ?? 'Sincronização concluída.',
                result.error ? 'error' : 'success',
              );
            });
          }}
          disabled={busy}
        >
          <RefreshCw size={15} className={busy ? 'spin' : undefined} aria-hidden />
          Sincronizar agora
        </button>
        <button
          type="button"
          className="button button-ghost"
          onClick={() => {
            if (
              window.confirm(
                'Sair da conta? Os dados continuam salvos neste navegador.',
              )
            ) {
              void signOut().then(() =>
                pushToast('Você saiu da conta.', 'info'),
              );
            }
          }}
        >
          <LogOut size={15} aria-hidden />
          Sair
        </button>
      </div>
    </div>
  );
}

export function CloudAccount() {
  const status = useCloudStore((state) => state.status);
  const user = useCloudStore((state) => state.user);
  const error = useCloudStore((state) => state.error);

  return (
    <section className="panel cloud-panel">
      <div className="panel-head">
        <h2>
          {status === 'disabled' ? (
            <CloudOff size={17} aria-hidden />
          ) : (
            <Cloud size={17} aria-hidden />
          )}
          Conta e nuvem
        </h2>
        <span className={`status-chip ${statusTone(status)}`}>
          {statusLabel(status)}
        </span>
      </div>

      {status === 'disabled' ? (
        <>
          <p className="panel-sub">
            A sincronização ainda não está configurada neste build. Os dados
            continuam salvos no navegador.
          </p>
          <p className="panel-hint">
            Para ativar, crie um projeto no Supabase e defina{' '}
            <code>VITE_SUPABASE_URL</code> e{' '}
            <code>VITE_SUPABASE_ANON_KEY</code> antes do build.
          </p>
        </>
      ) : user ? (
        <SignedInAccount />
      ) : (
        <>
          <p className="panel-sub">
            Entre para manter a rotina, as tarefas e o histórico iguais no
            computador e no celular. Sem conta, tudo continua local.
          </p>
          {error ? (
            <p className="form-error">
              <AlertTriangle size={14} aria-hidden /> {error}
            </p>
          ) : null}
          <SignedOutForm />
        </>
      )}

      {status !== 'disabled' ? (
        <p className="panel-hint">
          <Lock size={12} aria-hidden /> Cada conta só acessa os próprios dados
          (RLS no Postgres).
        </p>
      ) : null}
    </section>
  );
}
