import React, { useState } from 'react';
import { MailCheck } from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import type { UserRole } from '../types/booking';

interface AuthGateProps {
  onAuthenticated: () => void;
}

export function AuthGate({ onAuthenticated }: AuthGateProps) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [startup, setStartup] = useState('');
  const [role, setRole] = useState<Exclude<UserRole, 'admin'>>('founder');
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setError('');
    setInfoMessage('');
    setLoading(true);
    try {
      if (mode === 'login') {
        const { error: signInErr } = await supabase.auth.signInWithPassword({ email, password });
        if (signInErr) throw signInErr;
        onAuthenticated();
      } else {
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: fullName,
              startup_or_project: startup,
              role,
            },
          },
        });
        if (signUpErr) throw signUpErr;

        if (data.session) {
          onAuthenticated();
        } else {
          setMode('login');
          setPassword('');
          setInfoMessage(
            `Conta criada! Enviamos um e-mail de confirmação para ${email}. Confirme seu cadastro pelo link no e-mail e depois faça login abaixo.`
          );
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro de autenticação.';
      if (msg.toLowerCase().includes('email not confirmed')) {
        setError(
          'Seu e-mail ainda não foi confirmado. Verifique sua caixa de entrada (ou spam), clique no link de confirmação e faça login novamente.'
        );
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F5F7FB] p-4 dark:bg-[#061028]">
      <div className="w-full max-w-md rounded-2xl border border-[#DDE5F4] bg-white p-6 shadow-sm dark:border-[#1E356B] dark:bg-[#0A1A3F]">
        <div className="mb-5 text-center">
          <h1 className="text-xl font-bold text-[#0A1A3F] dark:text-[#F4F7FF]">Ocean Agenda</h1>
          <p className="text-xs text-[#475A80] dark:text-[#6FA8FF]">
            Reserva de Salas e Mentorias — Samsung Ocean
          </p>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-[#F5F7FB] p-1 text-xs font-medium dark:bg-[#112554]">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`rounded-lg py-2 ${
              mode === 'login'
                ? 'bg-[#0A1A3F] text-white shadow-xs dark:bg-[#6FA8FF] dark:text-[#0A1A3F]'
                : 'text-[#475A80] dark:text-[#9FB4DE]'
            }`}
          >
            Entrar
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setError('');
              setInfoMessage('');
            }}
            className={`rounded-lg py-2 ${
              mode === 'signup'
                ? 'bg-[#0A1A3F] text-white shadow-xs dark:bg-[#6FA8FF] dark:text-[#0A1A3F]'
                : 'text-[#475A80] dark:text-[#9FB4DE]'
            }`}
          >
            Criar Conta
          </button>
        </div>

        {infoMessage && (
          <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-[#6FA8FF] bg-[#EDF4FF] p-3 text-xs text-[#0A1A3F] dark:border-[#6FA8FF]/50 dark:bg-[#112554] dark:text-[#F4F7FF]">
            <MailCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#0A1A3F] dark:text-[#6FA8FF]" />
            <span>{infoMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === 'signup' && (
            <>
              <input
                type="text"
                required
                placeholder="Nome completo"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-lg border border-[#DDE5F4] bg-white px-3 py-2 text-sm text-[#0A1A3F] dark:border-[#1E356B] dark:bg-[#112554] dark:text-[#F4F7FF]"
              />
              <input
                type="text"
                placeholder="Startup ou Projeto"
                value={startup}
                onChange={(e) => setStartup(e.target.value)}
                className="w-full rounded-lg border border-[#DDE5F4] bg-white px-3 py-2 text-sm text-[#0A1A3F] dark:border-[#1E356B] dark:bg-[#112554] dark:text-[#F4F7FF]"
              />
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as Exclude<UserRole, 'admin'>)}
                className="w-full rounded-lg border border-[#DDE5F4] bg-white px-3 py-2 text-sm text-[#0A1A3F] dark:border-[#1E356B] dark:bg-[#112554] dark:text-[#F4F7FF]"
              >
                <option value="founder">Founder</option>
                <option value="residente">Residente (requer aprovação)</option>
                <option value="mentorado">Mentorado / Builder (requer aprovação)</option>
              </select>
            </>
          )}
          <input
            type="email"
            required
            placeholder="E-mail"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-lg border border-[#DDE5F4] bg-white px-3 py-2 text-sm text-[#0A1A3F] dark:border-[#1E356B] dark:bg-[#112554] dark:text-[#F4F7FF]"
          />
          <input
            type="password"
            required
            placeholder="Senha"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-lg border border-[#DDE5F4] bg-white px-3 py-2 text-sm text-[#0A1A3F] dark:border-[#1E356B] dark:bg-[#112554] dark:text-[#F4F7FF]"
          />

          <div className="rounded-xl border border-[#DDE5F4] bg-[#F5F7FB] px-3 py-2 text-[11px] leading-relaxed text-[#475A80] dark:border-[#1E356B] dark:bg-[#112554]/70 dark:text-[#9FB4DE]">
            {mode === 'signup'
              ? 'Após criar sua conta, você receberá um e-mail de confirmação. Confirme o link no seu e-mail e depois faça o login para acessar.'
              : 'Novo por aqui? Crie sua conta na aba acima, confirme o e-mail que enviarmos (confira também o spam) e depois faça login.'}
          </div>

          {error && (
            <p className="rounded-lg border border-[#FFAA8A] bg-[#FFF2EC] px-3 py-2 text-xs text-[#5A210D] dark:bg-[#3A1812] dark:text-[#FFAA8A]">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-[#0A1A3F] py-2.5 text-sm font-semibold text-white hover:bg-[#112554] disabled:opacity-50 dark:bg-[#6FA8FF] dark:text-[#0A1A3F]"
          >
            {loading ? 'Processando...' : mode === 'login' ? 'Entrar' : 'Cadastrar'}
          </button>
        </form>
      </div>
    </div>
  );
}
