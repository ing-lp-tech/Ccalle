import { useState, type FormEvent } from 'react';
import { supabase, errorMessage } from '../lib/supabase';
import { Button, Field, Input } from '../components/ui';

export function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setLoading(false);
    if (error) setError(errorMessage(error));
  };

  return (
    <div className="flex min-h-dvh items-center justify-center bg-ground px-4 py-10">
      <div className="anim-rise w-full max-w-[380px]">
        <img src="/logo.png" alt="Ccalle" width={640} height={270} className="h-auto w-[220px]" />
        <h1 className="font-condensed mt-8 text-[28px] font-semibold leading-8">Administración de fábrica</h1>
        <p className="mt-2 text-sm text-muted">Ingresá con el usuario que te dio el administrador.</p>

        <form onSubmit={submit} className="mt-8 flex flex-col gap-4" noValidate>
          <Field label="Email">
            {(p) => <Input {...p} type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} required />}
          </Field>
          <Field label="Contraseña" error={error}>
            {(p) => <Input {...p} type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />}
          </Field>
          <Button type="submit" variant="primary" loading={loading} disabled={!email || !password} className="mt-2 h-10 w-full">
            Ingresar
          </Button>
        </form>
      </div>
    </div>
  );
}
