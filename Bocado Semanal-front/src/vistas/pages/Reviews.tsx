import { EmptyNotice } from "../components/UI";

export default function Reviews() {
  return (
    <main className="page-wrap">
      <h1>Calificaciones</h1>
      <EmptyNotice title="Aún no hay calificaciones" text="Aquí se mostrarán las valoraciones cuando el módulo esté disponible." />
    </main>
  );
}
