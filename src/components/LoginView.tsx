"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Lock, ShieldCheck } from "lucide-react";

interface LoginViewProps {
  establishmentName: string;
  needsInitialSetup: boolean;
}

export function LoginView({
  establishmentName,
  needsInitialSetup,
}: LoginViewProps) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const endpoint = needsInitialSetup
        ? "/api/auth/setup"
        : "/api/auth/login";
      const payload = needsInitialSetup
        ? { name, email, password }
        : { email, password };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error ?? "Não foi possível autenticar.");
        return;
      }

      router.push("/");
      router.refresh();
    } catch {
      setError("Erro de comunicação com o servidor.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-white p-6 sm:p-8 shadow-xl space-y-6">
        <div className="text-center space-y-2">
          <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
            {needsInitialSetup ? (
              <ShieldCheck className="h-6 w-6" />
            ) : (
              <Lock className="h-6 w-6" />
            )}
          </div>
          <div className="text-xl font-bold tracking-tight text-slate-900">
            CIVO · {establishmentName}
          </div>
          <h1 className="text-lg font-semibold text-slate-800">
            {needsInitialSetup
              ? "Configuração do Administrador Inicial"
              : "Acesso ao Painel"}
          </h1>
          <p className="text-sm text-slate-500">
            {needsInitialSetup
              ? "Nenhum usuário cadastrado nesta instalação. Crie o primeiro administrador para proteger o sistema."
              : "Entre com seu e-mail e senha cadastrados."}
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {needsInitialSetup && (
            <div>
              <label
                htmlFor="name"
                className="block text-sm font-medium text-slate-700"
              >
                Nome completo
              </label>
              <input
                id="name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex.: João Silva"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="email"
              className="block text-sm font-medium text-slate-700"
            >
              E-mail
            </label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@estabelecimento.com"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="block text-sm font-medium text-slate-700"
            >
              Senha {needsInitialSetup && "(mínimo 8 caracteres)"}
            </label>
            <input
              id="password"
              type="password"
              required
              minLength={needsInitialSetup ? 8 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-60 transition-colors"
          >
            {submitting
              ? "Processando..."
              : needsInitialSetup
                ? "Criar Administrador e Entrar"
                : "Entrar"}
          </button>
        </form>
      </div>
    </div>
  );
}
