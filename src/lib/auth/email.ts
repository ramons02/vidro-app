const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Remove espaços das pontas e passa para minúsculas, como a API faz. */
export function normalizarEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function emailValido(email: string): boolean {
  return EMAIL_VALIDO.test(normalizarEmail(email));
}
