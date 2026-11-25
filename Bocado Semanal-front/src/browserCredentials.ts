type PasswordData = Credential & { id: string; password?: string };
type PasswordConstructor = new (data: { id: string; password: string; name: string }) => Credential;

export async function saveBrowserCredential(email: string, password: string, name: string) {
  const Password = (window as Window & { PasswordCredential?: PasswordConstructor }).PasswordCredential;
  if (!window.isSecureContext || !Password || !navigator.credentials?.store) return;
  try { await navigator.credentials.store(new Password({ id: email, password, name })); } catch { /* El navegador puede no permitir guardar la cuenta. */ }
}

export async function getBrowserCredential(email: string): Promise<string | null> {
  if (!window.isSecureContext || !("PasswordCredential" in window) || !navigator.credentials?.get) return null;
  try {
    const credential = await navigator.credentials.get({ password: true, mediation: "optional" } as CredentialRequestOptions) as PasswordData | null;
    return credential?.type === "password" && credential.id.toLowerCase() === email.toLowerCase() && credential.password ? credential.password : null;
  } catch { return null; }
}