import { useEffect, useRef } from "react";
import mealPrepImage from "../../assets/about-meal-prep.png";

const galleryImages = [
  mealPrepImage,
  "https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=700&q=85",
  "https://images.unsplash.com/photo-1466637574441-749b8f19452f?auto=format&fit=crop&w=700&q=85",
  "https://images.unsplash.com/photo-1498837167922-ddd27525d352?auto=format&fit=crop&w=700&q=85",
  "https://images.unsplash.com/photo-1504754524776-8f4f37790ca0?auto=format&fit=crop&w=700&q=85",
];

export default function About({ go }: any) {
  const galleryRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const gallery = galleryRef.current;
    if (!gallery) return;
    const timer = window.setInterval(() => {
      const reachedEnd = gallery.scrollLeft + gallery.clientWidth >= gallery.scrollWidth - 2;
      gallery.scrollLeft = reachedEnd ? 0 : gallery.scrollLeft + 1;
    }, 28);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <main className="about-page">
      <section className="about-hero" aria-labelledby="about-title">
        <div className="about-hero-heading">
          <span aria-hidden="true">♨</span>
          <p>Más que un negocio</p>
          <h1 id="about-title">Somos familia</h1>
        </div>
        <div className="about-carousel">
          <div className="about-gallery" ref={galleryRef} aria-label="Momentos alrededor de la comida">
            {galleryImages.map((image, index) => (
              <img key={image} className={`about-gallery-image image-${index + 1}`} src={image} alt="" />
            ))}
          </div>
        </div>
      </section>
      <section className="page-wrap about-story">
        <div className="about-story-copy">
          <p className="section-kicker">NUESTRA HISTORIA</p>
          <h2>Todo comenzó con una necesidad cotidiana</h2>
          <p>Bocado Semanal nació al reconocer una realidad que viven muchas personas: entre el trabajo, las responsabilidades y las actividades del día a día, encontrar tiempo para cocinar puede convertirse en un verdadero desafío.</p>
          <p>Con frecuencia, las jornadas ocupadas hacen que preparar alimentos diariamente sea complicado, llevando a las personas a buscar alternativas rápidas que no siempre cumplen con sus gustos o con el deseo de disfrutar una comida casera.</p>
          <p>Fue a partir de esta necesidad que surgió la idea de Bocado Semanal: crear una alternativa que permitiera a las personas disfrutar de alimentos caseros, ricos y preparados con dedicación, sin tener que preocuparse por cocinar todos los días.</p>
          <p>Pero la idea no se enfocó únicamente en quienes buscan una opción práctica para alimentarse. También se identificó la oportunidad de apoyar a pequeños proveedores y negocios de comida, facilitándoles la publicación de sus menús y la organización de sus pedidos.</p>
          <p>Así comenzó a tomar forma un proyecto que busca conectar a quienes preparan alimentos con quienes desean disfrutarlos, haciendo que encontrar, elegir y pedir comida sea una experiencia más sencilla.</p>
          <p>Lo que comenzó como una necesidad cotidiana se convirtió en una propuesta con un propósito: hacer más fácil la vida de las personas a través de la comida casera, la comodidad y la conexión entre clientes y proveedores.</p>
          <p>Hoy, Bocado Semanal representa esa idea: disfrutar de buenos alimentos durante la semana, de una manera práctica y organizada.</p>
          <button className="btn primary" onClick={() => go("menu")}>Conoce nuestros menús</button>
        </div>
      </section>

      <section className="page-wrap meal-prep-section">
        <div className="meal-prep-image">
          <img src={mealPrepImage} alt="Comidas preparadas para organizar la semana" />
        </div>
        <div className="meal-prep-content">
          <p className="section-kicker">NUESTRO PROPÓSITO</p>
          <h2>¿Qué es el meal prep?</h2>
          <p>
            El <strong>meal prep</strong> es una forma de organizar las comidas de la semana con platillos
            preparados con anticipación. Te ayuda a alimentarte mejor incluso cuando el tiempo no alcanza
            para cocinar todos los días.
          </p>
          <div className="meal-prep-points">
            <article>
              <span>01</span>
              <p><strong>Comida lista para tu ritmo.</strong> Pensada para estudiantes, personas con jornadas completas, adultos mayores y cualquiera que quiera comer rico sin pasar horas en la cocina.</p>
            </article>
            <article>
              <span>02</span>
              <p><strong>Más opciones, mejor organización.</strong> Cada semana puedes elegir entre menús variados y planear tus comidas con mayor facilidad.</p>
            </article>
            <article>
              <span>03</span>
              <p><strong>Una oportunidad para quienes disfrutan cocinar.</strong> Bocado Semanal permite que cocineros desde casa compartan los platillos que desean preparar cada semana.</p>
            </article>
          </div>
        </div>
      </section>
    </main>
  );
}
