'use client';

import { useEffect, useState } from 'react';
import {
  Sun,
  Moon,
  Download,
  Clock,
  Check,
  ArrowLeft,
  ShieldCheck,
  LogOut,
  KeyRound,
  Eye,
  EyeOff,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { performFastLogout } from '@/lib/logout';
import { useWorkspace } from './WorkspaceProvider';
import AvatarBadge, { AVATAR_OPTIONS } from './AvatarBadge';
import type { AvatarStyle, ThemeMode } from '@/types/workspace';

export default function ProfilePanel({
  onBack,
  onRequestLoadTemplate,
}: {
  onBack: () => void;
  onRequestLoadTemplate?: () => void;
}) {
  const { snapshot, updateProfile, exportBackupJson, showToast } = useWorkspace();
  const profile = snapshot.profile;

  const [fullName, setFullName] = useState(profile.full_name);
  const [username, setUsername] = useState(profile.username);
  const [avatar, setAvatar] = useState<AvatarStyle>(profile.avatar);
  const [defaultFocus, setDefaultFocus] = useState(profile.default_focus_minutes);
  const [saving, setSaving] = useState(false);

  // In-app password reset state
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [changingPass, setChangingPass] = useState(false);
  const [passNotice, setPassNotice] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  // Instant single-click logout state
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    setFullName(profile.full_name);
    setUsername(profile.username);
    setAvatar(profile.avatar);
    setDefaultFocus(profile.default_focus_minutes);
  }, [profile.full_name, profile.username, profile.avatar, profile.default_focus_minutes]);

  async function handleSaveAccount(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    await updateProfile({
      full_name: fullName.trim() || profile.full_name,
      username: username.trim().replace(/^@+/, ''),
      avatar,
      default_focus_minutes: Math.min(120, Math.max(15, Number(defaultFocus) || 30)),
    });
    setSaving(false);
  }

  async function handleThemeChange(theme: ThemeMode) {
    await updateProfile({ theme });
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPassNotice(null);

    if (newPassword.length < 8) {
      setPassNotice({
        type: 'err',
        text: 'A nova senha deve ter pelo menos 8 caracteres.',
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPassNotice({
        type: 'err',
        text: 'A confirmacao de senha nao confere.',
      });
      return;
    }

    setChangingPass(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) {
        const msg = error.message.toLowerCase().includes('different')
          ? 'A nova senha deve ser diferente da senha atual.'
          : error.message;
        setPassNotice({ type: 'err', text: msg });
      } else {
        setNewPassword('');
        setConfirmPassword('');
        setPassNotice({
          type: 'ok',
          text: 'Sua senha foi redefinida com sucesso.',
        });
        showToast('Senha redefinida com sucesso.');
      }
    } catch (err) {
      setPassNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao redefinir senha.',
      });
    } finally {
      setChangingPass(false);
    }
  }

  function handleLogoutClick() {
    if (loggingOut) return;
    setLoggingOut(true);
    void performFastLogout();
  }

  const totalHours = Math.floor(profile.total_focused_minutes / 60);
  const totalRemMin = profile.total_focused_minutes % 60;

  return (
    <section className="animate-tab max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="glass-card rounded-2xl p-5 shadow-retro flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3.5">
          <AvatarBadge avatar={avatar} name={fullName || 'K'} size="lg" />
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-display text-xl font-bold text-y2k-ink">
                Perfil e Preferencias
              </h2>
              <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-y2k-lilacSoft border border-y2k-border text-y2k-ink">
                CONTA PESSOAL
              </span>
            </div>
            <p className="text-xs text-y2k-muted">
              Gerencie seus dados, redefina sua senha, escolha a aparencia e exporte backups.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onBack}
          className="px-3.5 py-2 rounded-xl bg-white border border-y2k-border text-xs font-display font-semibold text-y2k-ink hover:bg-y2k-lilacSoft transition inline-flex items-center gap-1.5 self-start sm:self-auto"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Voltar ao Workspace</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Account & Focus Preference Form (7 cols) */}
        <form
          onSubmit={handleSaveAccount}
          className="lg:col-span-7 glass-card rounded-2xl p-5 shadow-retro space-y-4"
        >
          <div className="pb-3 border-b border-y2k-border flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-y2k-ink">
              Dados da Conta
            </h3>
            <span className="inline-flex items-center gap-1 font-mono text-[10px] text-y2k-muted">
              <Clock className="w-3 h-3" />
              Total focado: {totalHours > 0 ? `${totalHours}h ` : ''}
              {totalRemMin}m
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-y2k-ink mb-1">
                Nome de Exibicao
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-white border border-y2k-border text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-y2k-ink mb-1">
                @username
              </label>
              <div className="relative">
                <span className="font-mono text-xs text-y2k-muted absolute left-3 top-2">@</span>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value.replace(/^@+/, ''))}
                  placeholder="seuusuario"
                  className="w-full pl-7 pr-3 py-2 rounded-xl bg-white border border-y2k-border text-xs font-mono"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-y2k-ink mb-1">
              E-mail Autenticado
            </label>
            <input
              type="email"
              disabled
              value={profile.email}
              className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-y2k-border text-xs font-mono text-y2k-muted cursor-not-allowed"
            />
          </div>

          {/* Avatar Picker */}
          <div>
            <label className="block text-xs font-semibold text-y2k-ink mb-2">
              Avatar Y2K
            </label>
            <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
              {AVATAR_OPTIONS.map((opt) => {
                const selected = avatar === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setAvatar(opt.key)}
                    className={`p-2 rounded-xl border flex flex-col items-center gap-1 transition ${
                      selected
                        ? 'border-y2k-ink bg-y2k-lilacSoft/70 shadow-retro'
                        : 'border-y2k-border bg-white/80 hover:bg-y2k-lilacSoft/30'
                    }`}
                  >
                    <AvatarBadge avatar={opt.key} name={fullName || 'K'} size="sm" />
                    <span className="font-mono text-[9px] text-y2k-muted truncate w-full text-center">
                      {opt.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Default Focus Duration */}
          <div className="pt-2 border-t border-y2k-border">
            <label className="block text-xs font-semibold text-y2k-ink mb-1">
              Duracao Padrao do Timer de Foco (15 a 120 min)
            </label>
            <div className="flex items-center gap-3">
              <input
                type="number"
                min={15}
                max={120}
                value={defaultFocus}
                onChange={(e) => setDefaultFocus(Number(e.target.value))}
                className="w-28 px-3 py-2 rounded-xl bg-white border border-y2k-border text-xs font-mono"
              />
              <span className="text-xs text-y2k-muted">
                minutos ao iniciar o aplicativo
              </span>
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-y2k-ink text-white font-display font-semibold text-xs shadow-retro inline-flex items-center gap-1.5"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{saving ? 'Salvando...' : 'Salvar Alteracoes'}</span>
            </button>
          </div>
        </form>

        {/* Right Column: Appearance + In-App Password Reset + Session/Data (5 cols) */}
        <div className="lg:col-span-5 space-y-5">
          {/* Theme Switcher */}
          <div className="glass-card rounded-2xl p-5 shadow-retro-pink space-y-3">
            <h3 className="font-display text-base font-bold text-y2k-ink">
              Aparencia
            </h3>
            <p className="text-xs text-y2k-muted">
              Alterne entre Clean Pastel Y2K e Cyber Pastel Y2K.
            </p>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() => handleThemeChange('light')}
                className={`p-3.5 rounded-2xl border text-left transition space-y-2 ${
                  profile.theme === 'light'
                    ? 'border-y2k-ink ring-2 ring-y2k-lilac bg-gradient-to-br from-[#FFF5F9] via-[#F6F2FF] to-[#EEFCFF]'
                    : 'border-y2k-border bg-white/80 hover:border-y2k-ink/40'
                }`}
              >
                <Sun className="w-4 h-4 text-[#2D223C]" />
                <div>
                  <span className="font-display font-bold text-xs text-[#2D223C] block">
                    Modo Claro
                  </span>
                  <span className="font-mono text-[10px] text-[#685B7E]">
                    Clean Pastel Y2K
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleThemeChange('dark')}
                className={`p-3.5 rounded-2xl border text-left transition space-y-2 ${
                  profile.theme === 'dark'
                    ? 'border-y2k-cyan ring-2 ring-y2k-cyan/60 bg-[#161224]'
                    : 'border-[#382E5C] bg-[#211B36] hover:border-y2k-lilac'
                }`}
              >
                <Moon className="w-4 h-4 text-[#7AE2F0]" />
                <div>
                  <span className="font-display font-bold text-xs text-[#F4F0FF] block">
                    Modo Escuro
                  </span>
                  <span className="font-mono text-[10px] text-[#A99EC9]">
                    Cyber Pastel Y2K
                  </span>
                </div>
              </button>
            </div>
          </div>

          {/* Redefinir Senha Estando Logada */}
          <form
            onSubmit={handleChangePassword}
            className="glass-card rounded-2xl p-5 shadow-retro space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-y2k-ink" />
                <h3 className="font-display text-base font-bold text-y2k-ink">
                  Redefinir Senha
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowPass((s) => !s)}
                className="text-y2k-muted hover:text-y2k-ink p-1"
                title={showPass ? 'Ocultar' : 'Mostrar'}
              >
                {showPass ? (
                  <EyeOff className="w-3.5 h-3.5" />
                ) : (
                  <Eye className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            <p className="text-xs text-y2k-muted">
              Atualize sua senha diretamente aqui sem precisar sair da sua conta.
            </p>

            {passNotice && (
              <div
                className={`p-2.5 rounded-xl border text-xs ${
                  passNotice.type === 'ok'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-rose-50 border-rose-200 text-rose-800'
                }`}
              >
                {passNotice.text}
              </div>
            )}

            <div className="space-y-2">
              <input
                type={showPass ? 'text' : 'password'}
                name="new_account_password"
                autoComplete="new-password"
                minLength={8}
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Nova senha (min. 8 caracteres)"
                className="w-full px-3 py-2 rounded-xl bg-white border border-y2k-border text-xs font-mono"
              />
              <input
                type={showPass ? 'text' : 'password'}
                name="confirm_account_password"
                autoComplete="new-password"
                minLength={8}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirmar nova senha"
                className="w-full px-3 py-2 rounded-xl bg-white border border-y2k-border text-xs font-mono"
              />
            </div>

            <button
              type="submit"
              disabled={changingPass}
              className="w-full py-2 rounded-xl bg-y2k-ink text-white font-display font-semibold text-xs shadow-retro disabled:opacity-60 transition"
            >
              {changingPass ? 'Atualizando senha...' : 'Redefinir minha senha'}
            </button>
          </form>

          {/* Data & Fast Logout */}
          <div className="glass-card rounded-2xl p-5 shadow-retro-cyan space-y-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-y2k-ink" />
              <h3 className="font-display text-base font-bold text-y2k-ink">
                Dados e Sessao
              </h3>
            </div>

            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={exportBackupJson}
                className="w-full py-2.5 px-4 rounded-xl bg-y2k-cyanSoft border border-y2k-cyan/70 text-y2k-ink font-display font-semibold text-xs inline-flex items-center justify-center gap-2 hover:brightness-95 transition"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Exportar Backup (JSON)</span>
              </button>

              {onRequestLoadTemplate && (
                <button
                  type="button"
                  onClick={onRequestLoadTemplate}
                  className="w-full py-2.5 px-4 rounded-xl bg-y2k-lilacSoft/70 hover:bg-y2k-lilacSoft border border-y2k-border text-y2k-ink font-display font-semibold text-xs inline-flex items-center justify-center gap-2 transition"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Carregar Template de Exemplo</span>
                </button>
              )}

              <button
                type="button"
                disabled={loggingOut}
                onClick={handleLogoutClick}
                className="w-full py-2.5 px-4 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800 font-display font-semibold text-xs inline-flex items-center justify-center gap-2 disabled:opacity-60 transition"
              >
                {loggingOut ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <LogOut className="w-3.5 h-3.5" />
                )}
                <span>{loggingOut ? 'Saindo...' : 'Sair da Conta'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
