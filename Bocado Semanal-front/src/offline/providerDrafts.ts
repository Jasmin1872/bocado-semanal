import { readSessionUser } from "../rememberAccount";

export type LocalDish = { _id: string; name: string; description: string; ingredients?: string; price: number; available: boolean; photo?: string; usedInMenu?: boolean };
export type LocalDraft = { _id: string; clientId: string; sourceId?: string; baseUpdatedAt?: string; week: string; startDate: string; endDate: string; price: number; status: "borrador"; dishes: LocalDish[]; offline: true };
function key() { const user = readSessionUser(); if (!user || user.role !== "proveedor") throw new Error("No se pudo identificar al proveedor."); return `bocado-borradores-${user.id}`; }
export function readDrafts(): LocalDraft[] { try { const data = JSON.parse(localStorage.getItem(key()) || "[]"); return Array.isArray(data) ? data : []; } catch { return []; } }
export function saveDraft(draft: LocalDraft) { localStorage.setItem(key(), JSON.stringify([draft, ...readDrafts().filter((item) => item._id !== draft._id)])); }
export function removeDraft(id: string) { localStorage.setItem(key(), JSON.stringify(readDrafts().filter((item) => item._id !== id))); }
export function localId() { return `local-${Date.now()}-${Math.random().toString(36).slice(2)}`; }