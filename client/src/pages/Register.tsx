import { cadastroSchema } from "@shared/conta";
import { useState } from "react";
import { Link, Redirect, useSearch } from "wouter";
import { retornoSeguro } from "@/lib/rascunho";
import { useAuth } from "@/contexts/AuthContext";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AuthLayout } from "@/components/AuthLayout";
import { CardContent, CardFooter } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

export default function Register() {
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  const { login, isAuthenticated } = useAuth();
  const next = retornoSeguro(new URLSearchParams(useSearch()).get("next"));

  const registerMutation = trpc.auth.register.useMutation({
    onSuccess: data => {
      toast.success("Conta criada. Boa viagem!");
      login(data);
    },
    onError: (error) => {
      const errors = error.data?.fields ?? {};
      setFields(errors);
      if (!Object.keys(errors).length) toast.error(error.message || "Erro ao fazer cadastro");
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const result = cadastroSchema.safeParse({ email, username, password });
    if (!result.success) {
      const errors: Record<string, string> = {};
      for (const issue of result.error.issues) errors[String(issue.path[0])] ??= issue.message;
      setFields(errors);
      return;
    }
    setFields({});
    registerMutation.mutate(result.data);
  };

  if (isAuthenticated) return <Redirect to={next} replace />;

  return (
    <AuthLayout titulo="Criar conta" descricao="Planeje e guarde suas viagens">
      <form onSubmit={handleSubmit} noValidate>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              aria-invalid={!!fields.email}
              aria-describedby="email-aviso"
              autoComplete="email"
              type="email"
              placeholder="email@exemplo.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <p id="email-aviso" role="status" className="text-sm text-muted-foreground">
              {fields.email ? <span className="text-destructive">{fields.email}</span> : ""}
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="username">Nome de Usuário</Label>
            <Input
              id="username"
              aria-invalid={!!fields.username}
              aria-describedby="username-aviso"
              autoComplete="username"
              type="text"
              placeholder="seunome"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              minLength={3}
            />
            <p id="username-aviso" role="status" className="text-sm text-muted-foreground">
              {fields.username ? <span className="text-destructive">{fields.username}</span> : "De 3 a 30 caracteres. Use letras, números, ponto, hífen ou sublinhado, sem espaços."}
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Senha</Label>
            <Input
              id="password"
              aria-invalid={!!fields.password}
              aria-describedby="password-aviso"
              autoComplete="new-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={8}
            />
            <p id="password-aviso" role="status" className="text-sm text-muted-foreground">
              {fields.password ? <span className="text-destructive">{fields.password}</span> : "Mínimo de 8 caracteres e máximo de 72 bytes. Letras acentuadas e emojis podem ocupar mais de um byte."}
            </p>
          </div>
        </CardContent>
        <CardFooter className="flex flex-col space-y-4 pt-4">
          <Button
            type="submit"
            className="w-full"
            disabled={registerMutation.isPending}
          >
            {registerMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Cadastrar
          </Button>
          <div className="text-sm text-center text-muted-foreground">
            Já tem uma conta?{" "}
            <Link href={`/login?next=${encodeURIComponent(next)}`} className="text-primary underline underline-offset-4">
              Faça login
            </Link>
          </div>
        </CardFooter>
      </form>
    </AuthLayout>
  );
}
