export type RememberedAccount = { name: string; email: string; role: "cliente" | "proveedor" | "admin" };

export function rememberSessionUser(user: RememberedAccount & { id?: string; _id?: string }) {
  const id = user?.id || user?._id;
  if (id && ["cliente", "proveedor", "admin"].includes(user.role)) sessionStorage.setItem("bocado-sesion-usuario", JSON.stringify({ id, role: user.role }));
}

export function rememberAccount(user: RememberedAccount & { id?: string; _id?: string }) {
  rememberSessionUser(user);
  if (user?.name && user?.email && ["cliente", "proveedor", "admin"].includes(user.role)) {
    localStorage.setItem("bocado-cuenta-recomendada", JSON.stringify({ name: user.name, email: user.email, role: user.role }));
  }
}

export function readRememberedAccount(): RememberedAccount | null {
  try {
    const user = JSON.parse(localStorage.getItem("bocado-cuenta-recomendada") || "null");
    if (!user || typeof user.name !== "string" || typeof user.email !== "string" || !["cliente", "proveedor", "admin"].includes(user.role)) return null;
    return user;
  } catch { return null; }
}
export function readSessionUser(): { id: string; role: "cliente" | "proveedor" | "admin" } | null {
  try {
    const user = JSON.parse(sessionStorage.getItem("bocado-sesion-usuario") || "null");
    if (!user || typeof user.id !== "string" || !["cliente", "proveedor", "admin"].includes(user.role)) return null;
    return user;
  } catch { return null; }
}