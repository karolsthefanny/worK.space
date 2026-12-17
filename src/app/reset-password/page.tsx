'use client';

import { useEffect, useState } from 'react';
import { Lock, Eye, EyeOff, Check, ArrowLeft, ShieldCheck } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { performFastLogout } from '@/lib/logout';

export default function ResetPasswordPage() {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [ready, setReady] = useState(false);
  const [checking, setChecking] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createClient();
    let mounted = true;

    async function checkRecoverySession() {
      const { data } = await supabase.auth.getSession();
      if (!mounted) return;
      if (data.session) {
        setReady(true);
        setChecking(false);
      } else {
        // Give implicit #access_token hash listener a brief moment if present
        setTimeout(async () => {
          const retry = await supabase.auth.getSession();
          if (!mounted) return;
          setReady(Boolean(retry.data.session));
          setChecking(false);
        }, 500);
      }
    }

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      if (event === 'PASSWORD_RECOVERY' || session) {
        setReady(true);
        setChecking(false);
      }
    });

    void checkRecoverySession();

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError('A nova senha deve ter pelo menos 8 caracteres.');
      return;
    }
    if (password !== confirmPassword) {
      setError('As duas senhas digitadas nao conferem.');
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const { error: updateErr } = await supabase.auth.updateUser({
        password,
      });

      if (updateErr) {
        setError(
          updateErr.message.toLowerCase().includes('different')
            ? 'A nova senha deve ser diferente da senha anterior.'
            : updateErr.message
        );
        setSaving(false);
        return;
      }

      // Sign out cleanly and redirect to /login with confirmation message
      await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
      await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
      window.location.replace('/login?reset=1');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao redefinir senha.');
      setSaving(false);
    }
  }

  return (
    <div className="relative min-h-[100dvh] flex items-center justify-center p-4 safe-top safe-bottom bg-gradient-to-br from-[#FFF5F9] via-[#F6F2FF] to-[#EEFCFF] overflow-x-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(#CBB2FE_1px,transparent_1px)] [background-size:24px_24px] opacity-30 pointer-events-none" />

      <div className="relative w-full max-w-md glass-card rounded-3xl p-7 sm:p-8 shadow-retro space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center rounded-xl dark:bg-white/95 dark:px-2.5 dark:py-1">
            <img
              src="/logo-workspace.png"
              alt="worK.space"
              className="h-10 w-auto object-contain"
            />
          </div>
          <span className="inline-flex items-center gap-1 font-mono text-[10px] px-2.5 py-1 rounded-full bg-y2k-lilacSoft border border-y2k-border text-y2k-ink shadow-retro">
            <ShieldCheck className="w-3 h-3" />
            NOVA SENHA
          </span>
        </div>

        <div>
          <h1 className="font-display text-2xl font-bold text-y2k-ink mb-1">
            Redefinir sua senha
          </h1>
          <p className="text-xs text-y2k-muted">
            Escolha uma nova senha segura com pelo menos 8 caracteres para sua conta.
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
            {error}
          </div>
        )}

        {checking ? (
          <div className="py-8 text-center font-mono text-xs text-y2k-muted">
            Validando link de redefinicao...
          </div>
        ) : !ready ? (
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
              Este link de redefinicao expirou ou ja foi utilizado. Solicite um novo link na tela de login.
            </div>
            <a
              href="/login?mode=forgot"
              className="w-full py-2.5 rounded-xl bg-y2k-ink text-white font-display font-semibold text-xs shadow-retro flex items-center justify-center gap-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Solicitar novo link</span>
            </a>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-y2k-ink mb-1">
                Nova senha
              </label>
              <div className="relative">
                <Lock className="w-3.5 h-3.5 text-y2k-muted absolute left-3 top-3" />
                <input
                  type={showPass ? 'text' : 'password'}
                  name="new_password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimo 8 caracteres"
                  className="w-full pl-9 pr-9 py-2.5 rounded-xl bg-white/90 border border-y2k-border text-xs font-mono focus:outline-none focus:border-y2k-ink transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((s) => !s)}
                  className="absolute right-3 top-2.5 text-y2k-muted hover:text-y2k-ink"
                  title={showPass ? 'Ocultar' : 'Mostrar'}
                >
                  {showPass ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-y2k-ink mb-1">
                Confirmar nova senha
              </label>
              <div className="relative">
                <Lock className="w-3.5 h-3.5 text-y2k-muted absolute left-3 top-3" />
                <input
                  type={showPass ? 'text' : 'password'}
                  name="confirm_password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repita a nova senha"
                  className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-white/90 border border-y2k-border text-xs font-mono focus:outline-none focus:border-y2k-ink transition"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 rounded-xl bg-y2k-ink text-white font-display font-semibold text-xs shadow-retro hover:opacity-90 disabled:opacity-60 transition flex items-center justify-center gap-2"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{saving ? 'Salvando nova senha...' : 'Salvar nova senha'}</span>
            </button>

            <div className="pt-2 text-center">
              <button
                type="button"
                onClick={() => void performFastLogout()}
                className="text-xs text-y2k-muted hover:text-y2k-ink transition"
              >
                Cancelar e voltar ao login
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
