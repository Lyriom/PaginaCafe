export const site = {
  name: "Bruma Sur",
  descriptor: "Selección de Loja",
  location: "Loja, Ecuador",
  phoneDisplay: "+593 96 255 1884",
  phoneLocal: "096 255 1884",
  phoneE164: "+593962551884",
  whatsappNumber: "593962551884",
} as const;

export const whatsappUrl = (message: string) =>
  `https://wa.me/${site.whatsappNumber}?text=${encodeURIComponent(message)}`;

export const messages = {
  info: `Hola ${site.name}, quiero información sobre el café premium de 400 g.`,
  order: `Hola ${site.name}, quiero pedir el café premium de 400 g.`,
  availability: `Hola ${site.name}, ¿me confirman precio y disponibilidad del café premium de 400 g?`,
  genericOrder: `Hola ${site.name}, quiero hacer un pedido de café.`,
  question: `Hola ${site.name}, tengo una pregunta sobre el café.`,
} as const;
