// DATOS DE EJEMPLO: NO SON PROVEEDORES NI PLATILLOS REALES.
// 5 platillos por proveedor (mínimo 3 y máximo 5 por menú semanal).
// Dos imágenes ilustrativas por platillo. La versión real deberá utilizar fotos
// verificadas y proporcionadas por los proveedores.
import demoContent from './demoContent.json';
export const { providers, meals } = demoContent;
export const getProvider = (id: string) => providers.find(provider => provider.id === id)!;
export const getMealsForProvider = (id: string) => meals.filter(meal => meal.providerId === id);
export const formatPrice = (number: number) => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 }).format(number);
export const faq = [
  { question: '¿Cómo funcionan los menús semanales?', answer: 'Cada proveedor publica un menú de entre 3 y 5 platillos. Puedes consultar las porciones e ingredientes y elegir de acuerdo con la disponibilidad.' },
  { question: '¿Con cuánta anticipación debo pedir?', answer: 'El proyecto establece un mínimo de 2 días hábiles entre la realización del pedido y su entrega. También se respetan las fechas límite de cada menú.' },
  { question: '¿Bocado Semanal tiene repartidores?', answer: 'No se contempla un servicio propio de reparto. Las condiciones de entrega dependerán de la logística comunicada por cada proveedor.' },
  { question: '¿Los platillos están siempre disponibles?', answer: 'La disponibilidad depende del inventario y la capacidad de producción de cada proveedor. Las cantidades disponibles se mostrarán en los platillos.' },
];
