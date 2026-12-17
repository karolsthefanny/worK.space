'use client';

import { useState, useTransition } from 'react';
import {
  Lock,
  Mail,
  User,
  ShieldCheck,
  ArrowRight,
  AlertTriangle,
  ArrowLeft,
  Eye,
  EyeOff,
} from 'lucide-react';
import {
  requestPasswordReset,
  signInWithEmail,
  signUpWithEmail,
} from '@/app/actions/auth';

export default function LoginForm({
  supabaseConfigured = true,
  initialMode = 'login',
  initialInfo = null,
  initialError = null,
}: {
  supabaseConfigured?: boolean;
  initialMode?: 'login' | 'signup' | 'forgot';
  initialInfo?: string | null;
  initialError?: string | null;
}) {
  const [mode, setMode] = useState<'login' | 'signup' | 'forgot'>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [info, setInfo] = useState<string | null>(initialInfo);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);

    startTransition(async () => {
      if (mode === 'forgot') {
        const res = await requestPasswordReset(email);
        if (res?.error) setError(res.error);
        else if (res?.message) setInfo(res.message);
        return;
      }

      const result =
        mode === 'login'
          ? await signInWithEmail(email, password)
          : await signUpWithEmail(fullName, email, password);

      if (result?.error) {
        setError(result.error);
      } else if (result?.created) {
        setMode('login');
        setPassword('');
        setInfo(result.message ?? 'Agora você ja pode logar na sua conta! ;)');
      } else if (result?.message) {
        setInfo(result.message);
      }
    });
  }

  return (
    <div className="relative min-h-[100dvh] flex items-center justify-center p-4 safe-top safe-bottom bg-gradient-to-br from-[#FFF5F9] via-[#F6F2FF] to-[#EEFCFF] overflow-x-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(#CBB2FE_1px,transparent_1px)] [background-size:24px_24px] opacity-30 pointer-events-none" />
      <div className="absolute top-16 left-1/4 w-72 h-72 bg-y2k-pink/25 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-16 right-1/4 w-72 h-72 bg-y2k-cyan/25 rounded-full blur-3xl pointer-events-none" />

      <div className="relative w-full max-w-md glass-card rounded-3xl p-7 sm:p-8 shadow-retro">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center rounded-xl dark:bg-white/95 dark:px-2.5 dark:py-1">
            <img
              src="/logo-workspace.png"
              alt="worK.space"
              className="h-10 w-auto object-contain"
            />
          </div>
          <span className="inline-flex items-center gap-1 font-mono text-[10px] px-2.5 py-1 rounded-full bg-y2k-lilacSoft border border-y2k-border text-y2k-ink shadow-retro">
            <ShieldCheck className="w-3 h-3" />
            FAZ AS COISAS CERTAS
          </span>
        </div>

        <h1 className="font-display text-2xl font-bold text-y2k-ink mb-1">
          {mode === 'login'
            ? 'Bem-vinda ao work.space'
            : mode === 'signup'
              ? 'Criar conta no worK.space'
              : 'Recuperar sua senha'}
        </h1>
        <p className="text-xs text-y2k-muted mb-5">
          {mode === 'forgot'
            ? 'Digite o e-mail da sua conta para receber o link seguro de redefinicao de senha.'
            : 'Central unificada de rotina academica, gestao profissional e visao estrategica.'}
        </p>

        {!supabaseConfigured && (
          <div className="mb-4 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <strong className="block font-display">Variaveis do Supabase ausentes no deploy</strong>
              <span>
                Adicione <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> e{' '}
                <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> em Environment Variables na Vercel e clique em <strong>Redeploy</strong>.
              </span>
            </div>
          </div>
        )}

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 space-y-1.5">
            <p>{error}</p>
            {error.toLowerCase().includes('ja possui uma conta') && (
              <div className="flex items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError(null);
                  }}
                  className="font-display font-bold underline text-rose-900"
                >
                  Ir para Login
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('forgot');
                    setError(null);
                  }}
                  className="font-display font-bold underline text-rose-900"
                >
                  Esqueci minha senha
                </button>
              </div>
            )}
          </div>
        )}

        {info && (
          <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
            {info}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'signup' && (
            <div>
              <label className="block text-xs font-semibold text-y2k-ink mb-1">
                Nome completo
              </label>
              <div className="relative">
                <User className="w-3.5 h-3.5 text-y2k-muted absolute left-3 top-3" />
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Seu nome"
                  className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-white/90 border border-y2k-border text-xs font-sans focus:outline-none focus:border-y2k-ink transition"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-y2k-ink mb-1">
              E-mail
            </label>
            <div className="relative">
              <Mail className="w-3.5 h-3.5 text-y2k-muted absolute left-3 top-3" />
              <input
                type="email"
                name="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="voce@work.space"
                className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-white/90 border border-y2k-border text-xs font-mono focus:outline-none focus:border-y2k-ink transition"
              />
            </div>
          </div>

          {mode !== 'forgot' && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-y2k-ink">Senha</label>
                {mode === 'login' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot');
                      setError(null);
                      setInfo(null);
                    }}
                    className="text-[11px] font-medium text-y2k-muted hover:text-y2k-ink underline transition"
                  >
                    Esqueci minha senha
                  </button>
                ) : (
                  <span className="font-mono text-[10px] text-y2k-muted">
                    MIN. 8 CARACTERES
                  </span>
                )}
              </div>
              <div className="relative">
                <Lock className="w-3.5 h-3.5 text-y2k-muted absolute left-3 top-3" />
                <input
                  type={showPass ? 'text' : 'password'}
                  name="password"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  required
                  minLength={mode === 'signup' ? 8 : 6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    mode === 'signup'
                      ? 'Min. 8 caracteres (senha exclusiva)'
                      : 'Sua senha'
                  }
                  className="w-full pl-9 pr-9 py-2.5 rounded-xl bg-white/90 border border-y2k-border text-xs font-mono focus:outline-none focus:border-y2k-ink transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((s) => !s)}
                  className="absolute right-3 top-2.5 text-y2k-muted hover:text-y2k-ink"
                  title={showPass ? 'Ocultar senha' : 'Ver senha'}
                >
                  {showPass ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={isPending}
            className="w-full py-2.5 rounded-xl bg-y2k-ink text-white font-display font-semibold text-xs tracking-wide hover:bg-y2k-ink/90 disabled:opacity-60 transition shadow-retro flex items-center justify-center gap-2"
          >
            <span>
              {isPending
                ? mode === 'forgot'
                  ? 'Enviando link...'
                  : 'Autenticando...'
                : mode === 'login'
                  ? 'Entrar no worK.space'
                  : mode === 'signup'
                    ? 'Criar conta'
                    : 'Enviar link de redefinicao'}
            </span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </form>

        <div className="mt-5 pt-4 border-t border-y2k-border text-center">
          {mode === 'forgot' ? (
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
                setInfo(null);
              }}
              className="text-xs text-y2k-muted hover:text-y2k-ink font-medium inline-flex items-center gap-1.5 transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Voltar para o login</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setMode(mode === 'login' ? 'signup' : 'login');
                setError(null);
                setInfo(null);
              }}
              className="text-xs text-y2k-muted hover:text-y2k-ink font-medium transition"
            >
              {mode === 'login'
                ? 'Ainda nao tem conta? Criar acesso gratuito'
                : 'Ja possui conta? Voltar para o login'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
