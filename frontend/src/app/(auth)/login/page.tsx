'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/store/auth';
import { Loader2 } from 'lucide-react';
import { GoogleSignInButton } from '@/components/GoogleSignInButton';

const schema = z.object({
  email: z.string().email('Enter a valid email'),
  password: z.string().min(1, 'Password is required'),
});

export default function LoginPage() {
  const router = useRouter();
  const params = useSearchParams();
  const setSession = useAuth((s) => s.setSession);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (values: z.infer<typeof schema>) => {
    try {
      const { data } = await api.post('/auth/login', values);
      setSession(data.token, data.user);
      toast.success(`Welcome back, ${data.user.name.split(' ')[0]}`);
      router.push(params.get('next') || '/dashboard');
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <div className="container py-16 max-w-md">
      <div className="card p-8">
        <h1 className="font-display text-3xl font-bold">Welcome back</h1>
        <p className="muted mt-1">Log in to keep building.</p>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
          <div>
            <label className="text-sm font-medium">Email</label>
            <input className="input mt-1" type="email" autoComplete="email" {...register('email')} />
            {errors.email && <p className="text-xs text-red-500 mt-1">{errors.email.message}</p>}
          </div>
          <div>
            <label className="text-sm font-medium">Password</label>
            <input className="input mt-1" type="password" autoComplete="current-password" {...register('password')} />
            {errors.password && <p className="text-xs text-red-500 mt-1">{errors.password.message}</p>}
          </div>
          <button className="btn-primary w-full" disabled={isSubmitting}>
            {isSubmitting && <Loader2 size={16} className="animate-spin" />} Log in
          </button>
        </form>

        <div className="mt-4 text-sm text-center">
          <Link href="/forgot-password" className="muted hover:text-brand-500">Forgot password?</Link>
        </div>
        <div className="my-6 flex items-center gap-3 text-xs muted">
          <div className="flex-1 h-px bg-[rgb(var(--border))]" /> or <div className="flex-1 h-px bg-[rgb(var(--border))]" />
        </div>
        <GoogleSignInButton />

        <div className="mt-3 text-xs text-center muted">
          By logging in, you agree to our Terms and Privacy Policy.
        </div>

        <p className="mt-6 text-sm text-center muted">
          New here? <Link href="/register" className="text-brand-500 font-medium">Create an account</Link>
        </p>
      </div>
    </div>
  );
}
