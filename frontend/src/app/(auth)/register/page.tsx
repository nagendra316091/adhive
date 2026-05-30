'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/store/auth';
import { Loader2 } from 'lucide-react';
import { GoogleSignInButton } from '@/components/GoogleSignInButton';

const schema = z.object({
  name: z.string().min(2, 'Too short'),
  email: z.string().email(),
  password: z.string().min(8, 'At least 8 characters'),
});

export default function RegisterPage() {
  const router = useRouter();
  const setSession = useAuth((s) => s.setSession);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (values: z.infer<typeof schema>) => {
    try {
      const { data } = await api.post('/auth/register', values);
      setSession(data.token, data.user);
      toast.success('Welcome to AdHive');
      router.push('/dashboard');
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <div className="container py-12 max-w-md">
      <div className="card p-8">
        <h1 className="font-display text-3xl font-bold">Create your account</h1>
        <p className="muted mt-1">Free to join. Buy and sell creative work in one place.</p>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
          <div>
            <label className="text-sm font-medium">Full name</label>
            <input className="input mt-1" {...register('name')} />
            {errors.name && <p className="text-xs text-red-500 mt-1">{errors.name.message}</p>}
          </div>
          <div>
            <label className="text-sm font-medium">Email</label>
            <input className="input mt-1" type="email" {...register('email')} />
            {errors.email && <p className="text-xs text-red-500 mt-1">{errors.email.message}</p>}
          </div>
          <div>
            <label className="text-sm font-medium">Password</label>
            <input className="input mt-1" type="password" {...register('password')} />
            {errors.password && <p className="text-xs text-red-500 mt-1">{errors.password.message}</p>}
          </div>
          <button className="btn-primary w-full" disabled={isSubmitting}>
            {isSubmitting && <Loader2 size={16} className="animate-spin" />} Create account
          </button>
        </form>

        <div className="my-6 flex items-center gap-3 text-xs muted">
          <div className="flex-1 h-px bg-[rgb(var(--border))]" /> or <div className="flex-1 h-px bg-[rgb(var(--border))]" />
        </div>
        <GoogleSignInButton />

        <p className="mt-6 text-sm text-center muted">
          Already have an account? <Link href="/login" className="text-brand-500 font-medium">Log in</Link>
        </p>
      </div>
    </div>
  );
}
