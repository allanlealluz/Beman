import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Download,
  HardDrive,
  Info,
  RotateCcw,
  Upload,
  User,
} from 'lucide-react';
import { Toggle } from '../components/Toggle';
import { useToast } from '../components/Toast';
import { CloudAccount } from '../components/CloudAccount';
import { clamp } from '../lib/format';
import {
  notificationPermissionState,
  requestNotificationPermission,
  type NotificationPermissionState,
} from '../lib/notifications';
import { useAppStore } from '../store/useAppStore';

function NumberField({
  label,
  hint,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  hint?: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <input
        type="number"
        min={min}
        max={max}
        value={value}
        onChange={(event) =>
          onChange(clamp(Number(event.target.value) || min, min, max))
        }
      />
      {hint ? <span className="field-hint">{hint}</span> : null}
    </label>
  );
}

type PermissionState = NotificationPermissionState;

export function SettingsPage() {
  const data = useAppStore((state) => state.data);
  const updateSettings = useAppStore((state) => state.updateSettings);
  const updateProfileName = useAppStore((state) => state.updateProfileName);
  const seedExample = useAppStore((state) => state.seedExample);
  const exportData = useAppStore((state) => state.exportData);
  const importData = useAppStore((state) => state.importData);
  const resetData = useAppStore((state) => state.resetData);
  const { pushToast } = useToast();

  const [name, setName] = useState(data.profile.name);
  const [permission, setPermission] = useState<PermissionState>(
    notificationPermissionState,
  );
  const [importMode, setImportMode] = useState<'replace' | 'merge'>('replace');
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setName(data.profile.name);
  }, [data.profile.name]);

  const handleExport = () => {
    const blob = new Blob([exportData()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `beman-dados-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    pushToast('Backup exportado em JSON.', 'success');
  };

  const handleImport = async (file: File | undefined) => {
    if (!file) return;

    if (importMode === 'replace') {
      const confirmed = window.confirm(
        'Importar substituindo tudo? O que você tem hoje e não estiver no arquivo ' +
          'será apagado (inclusive na nuvem, na próxima sincronização). ' +
          'Para apenas adicionar itens de rotina, escolha "Somar itens de rotina".',
      );
      if (!confirmed) return;
    }

    try {
      const raw = await file.text();
      const result = importData(raw, { mode: importMode });
      if (importMode === 'merge') {
        if (result.added > 0) {
          pushToast(
            result.skipped > 0
              ? `${result.added} item(ns) de rotina adicionados · ${result.skipped} já existiam.`
              : `${result.added} item(ns) de rotina adicionados.`,
            'success',
          );
        } else {
          pushToast('Nenhum item novo: todos já existiam.', 'info');
        }
      } else {
        pushToast('Dados importados com sucesso.', 'success');
      }
    } catch (error) {
      pushToast(
        error instanceof Error ? error.message : 'Falha ao importar o arquivo.',
        'error',
      );
    }
  };

  const requestNotifications = async () => {
    if (typeof Notification === 'undefined') {
      setPermission('unsupported');
      return;
    }

    const result = await requestNotificationPermission();
    setPermission(result);
    if (result === 'granted') {
      pushToast(
        'Notificações permitidas. Elas funcionam enquanto o app estiver aberto.',
        'success',
      );
    } else if (result === 'unsupported') {
      pushToast('Seu navegador não suporta notificações.', 'info');
    } else {
      pushToast('Permissão de notificação não concedida.', 'info');
    }
  };

  const storageKb = Math.max(
    1,
    Math.round(JSON.stringify(data).length / 1024),
  );

  return (
    <div className="page">
      <header className="page-head">
        <p className="eyebrow">
          <Info size={15} aria-hidden />
          Ajustes
        </p>
        <h1>Ajustes</h1>
        <p className="page-subtitle">
          Tudo fica salvo neste navegador. Com uma conta, os mesmos dados
          acompanham você em outros dispositivos.
        </p>
      </header>

      <div className="settings-grid">
        <CloudAccount />

        <section className="panel">
          <div className="panel-head">
            <h2>
              <User size={17} aria-hidden /> Perfil local
            </h2>
          </div>
          <form
            className="form-grid"
            onSubmit={(event) => {
              event.preventDefault();
              updateProfileName(name);
              pushToast('Nome atualizado.', 'success');
            }}
          >
            <label className="field field-span">
              <span className="field-label">Como quer ser chamado?</span>
              <input
                type="text"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Seu nome"
                maxLength={40}
              />
            </label>
            <div className="panel-actions field-span">
              <button type="submit" className="button button-primary">
                Salvar nome
              </button>
              <span className="panel-hint">
                Faz parte dos seus dados, local ou sincronizado.
              </span>
            </div>
          </form>
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2>Durações do pomodoro</h2>
          </div>
          <div className="form-grid">
            <NumberField
              label="Foco (min)"
              value={data.settings.focusMinutes}
              min={1}
              max={120}
              onChange={(focusMinutes) => updateSettings({ focusMinutes })}
            />
            <NumberField
              label="Pausa curta (min)"
              value={data.settings.shortBreakMinutes}
              min={1}
              max={60}
              onChange={(shortBreakMinutes) => updateSettings({ shortBreakMinutes })}
            />
            <NumberField
              label="Pausa longa (min)"
              value={data.settings.longBreakMinutes}
              min={1}
              max={120}
              onChange={(longBreakMinutes) => updateSettings({ longBreakMinutes })}
            />
            <NumberField
              label="Pausa longa a cada"
              hint="sessões de foco"
              value={data.settings.longBreakEvery}
              min={1}
              max={12}
              onChange={(longBreakEvery) => updateSettings({ longBreakEvery })}
            />
            <NumberField
              label="Meta diária"
              hint="pomodoros concluídos"
              value={data.settings.dailyGoalPomodoros}
              min={1}
              max={20}
              onChange={(dailyGoalPomodoros) =>
                updateSettings({ dailyGoalPomodoros })
              }
            />
          </div>
          <p className="panel-hint">
            As durações valem para as próximas sessões; uma sessão ativa mantém o
            tempo planejado.
          </p>
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2>Comportamento</h2>
          </div>
          <div className="toggle-list">
            <Toggle
              label="Som ao concluir"
              description="Um sino curto quando uma sessão termina."
              checked={data.settings.sound}
              onChange={(sound) => updateSettings({ sound })}
            />
            <Toggle
              label="Iniciar pausa automaticamente"
              description="Ao concluir um foco, começa a pausa curta ou longa."
              checked={data.settings.autoStartBreaks}
              onChange={(autoStartBreaks) => updateSettings({ autoStartBreaks })}
            />
            <Toggle
              label="Voltar ao foco automaticamente"
              description="Ao concluir uma pausa, inicia outra sessão de foco."
              checked={data.settings.autoStartFocus}
              onChange={(autoStartFocus) => updateSettings({ autoStartFocus })}
            />
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2>
              <Bell size={17} aria-hidden /> Notificações
            </h2>
            <span className="status-chip is-muted">
              {permission === 'granted'
                ? 'Permitidas'
                : permission === 'denied'
                  ? 'Bloqueadas'
                  : permission === 'unsupported'
                    ? 'Sem suporte'
                    : 'Não solicitadas'}
            </span>
          </div>
          <p className="panel-sub">
            O app avisa dentro da própria tela e pode usar a notificação do
            navegador enquanto estiver aberto. Lembretes com o app fechado (Web
            Push e e-mail) entram na próxima fase.
          </p>
          <div className="panel-actions">
            <button
              type="button"
              className="button button-ghost"
              onClick={() => void requestNotifications()}
              disabled={permission === 'unsupported' || permission === 'denied'}
            >
              <Bell size={15} aria-hidden />
              Ativar notificações
            </button>
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2>
              <HardDrive size={17} aria-hidden /> Seus dados
            </h2>
            <span className="status-chip is-muted">{storageKb} KB</span>
          </div>
          <p className="panel-sub">
            {data.routineItems.length} itens de rotina · {data.dailyTasks.length}{' '}
            tarefas diárias · {data.sessions.length} sessões
          </p>
          <p className="panel-sub">
            <label htmlFor="import-mode">
              Ao importar um JSON:
            </label>
          </p>
          <p className="panel-sub">
            <select
              id="import-mode"
              value={importMode}
              onChange={(event) =>
                setImportMode(event.target.value as 'replace' | 'merge')
              }
            >
              <option value="replace">
                Substituir tudo (restaurar backup)
              </option>
              <option value="merge">
                Somar itens de rotina (nada é apagado)
              </option>
            </select>
          </p>
          <div className="panel-actions panel-actions-wrap">
            <button type="button" className="button button-ghost" onClick={handleExport}>
              <Download size={15} aria-hidden />
              Exportar JSON
            </button>
            <button
              type="button"
              className="button button-ghost"
              onClick={() => fileInput.current?.click()}
            >
              <Upload size={15} aria-hidden />
              Importar JSON
            </button>
            <button
              type="button"
              className="button button-ghost"
              onClick={() => {
                seedExample();
                pushToast('Itens de exemplo adicionados.', 'success');
              }}
            >
              Adicionar exemplo
            </button>
            <button
              type="button"
              className="button button-danger"
              onClick={() => {
                if (
                  window.confirm(
                    'Apagar todos os seus dados? Isso inclui a cópia local e, se você estiver logado, a sincronizada. Exporte um backup antes.',
                  ) &&
                  window.confirm('Tem certeza? Esta ação não pode ser desfeita.')
                ) {
                  resetData();
                  pushToast('Dados apagados.', 'info');
                }
              }}
            >
              <RotateCcw size={15} aria-hidden />
              Limpar dados
            </button>
            <input
              ref={fileInput}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={(event) => {
                void handleImport(event.target.files?.[0]);
                event.target.value = '';
              }}
            />
          </div>
        </section>

        <section className="panel about-panel">
          <div className="panel-head">
            <h2>Sobre o Beman</h2>
            <span className="status-chip is-active">v0.2.0</span>
          </div>
          <p>
            Beman junta citações, rotina e foco em um só app. Os dados vivem no{' '}
            <code>localStorage</code> deste navegador e, se você entrar, são
            sincronizados com a sua conta.
          </p>
          <p>
            As citações vêm de APIs públicas (Bible API, Wikiquote, DummyJSON e
            MyMemory) e são armazenadas em cache. O site antigo foi preservado na
            pasta <code>legacy/</code> do repositório.
          </p>
          <p className="panel-hint">
            Próximas fases: lembretes com o app fechado (PWA com Web Push) e
            resumo diário por e-mail.
          </p>
        </section>
      </div>
    </div>
  );
}
