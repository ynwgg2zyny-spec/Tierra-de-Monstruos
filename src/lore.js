// Historia del juego: "La Línea Rota" (fiebre del ferrocarril en un Oeste salvaje con monstruos).
// Telegramas de la Compañía Hierro y Vapor, carteles de SE BUSCA, notas de las ruinas y diálogos.

export const INTRO = 'Hace siglos, un tren unía las cinco tierras de Monster Earth. Un día la línea se rompió y las bestias despertaron. Ahora la Compañía Hierro y Vapor busca pioneros valientes para tender la vía de nuevo. Te prometieron una fortuna. Te dieron un revólver oxidado y seis balas. Nadie te habló de los monstruos.';

// Carteles del sheriff: un guardián por territorio
export const WANTED = {
  jungla: { alias: 'El Rey de la Selva', d: 'Destrozó tres campamentos. Los monos le obedecen.', reward: 40 },
  desierto: { alias: 'El Vendado', d: 'Visto en la pirámide al atardecer. Si oyes arena moverse sin viento, corre.', reward: 40 },
  montanas: { alias: 'El Diablo Blanco', d: 'Cerró el paso de montaña. Lanza bolas de hielo como cañonazos.', reward: 40 },
  lagos: { alias: 'La Cosa del Lago', d: 'Hundió dos barcas. Nunca nades donde no veas tus pies.', reward: 40 },
  cuevas: { alias: 'El Hombre Murciélago', d: 'Nadie sabe si existe. Los mineros que bajaron no volvieron.', reward: 40 },
};

// Telegramas de la Compañía (se reciben por eventos)
export const TELEGRAMS = {
  inicio: 'BIENVENIDO PIONERO STOP ARMA ENTREGADA STOP BALAS SE DESCONTARAN DE SU SUELDO STOP DESPEJE LA LINEA STOP',
  jungla: 'ENHORABUENA STOP TRAMO JUNGLA DESPEJADO STOP SIGA HACIA DESIERTO STOP NO HAGA PREGUNTAS STOP',
  desierto: 'TRAMO DESIERTO DESPEJADO STOP IGNORE A LOS FORAJIDOS DEL CANON ROJO STOP SON MENTIROSOS STOP',
  montanas: 'TUNEL DE LA MONTANA LIBRE STOP LA COMPANIA ESTA SATISFECHA STOP SU PRIMA LLEGARA PRONTO STOP',
  lagos: 'PUENTE DEL LAGO DESPEJADO STOP SOLO QUEDA EL TRAMO FINAL STOP NO BAJE A LAS CUEVAS SIN ORDEN STOP',
  cuevas: 'LINEA COMPLETA STOP LA COMPANIA TOMARA EL CONTROL DE LA ESTACION FINAL STOP GRACIAS POR SUS SERVICIOS STOP',
  via: 'VIA TENDIDA STOP BUEN TRABAJO STOP RECUERDE QUE LA VIA ES PROPIEDAD DE HIERRO Y VAPOR STOP',
  escopeta: 'COMPRA DE ESCOPETA REGISTRADA STOP CARTUCHOS NO INCLUIDOS STOP',
};

// Notas encontradas junto a las ruinas de cada guardián
export const NOTES = {
  jungla: { t: 'Diario del guardavías', d: 'Primera estación de la línea. El Gorila vigila el andén desde que se fue el último tren. Es leal: cree que cualquiera que toque las vías es un ladrón. No le culpes. — B.' },
  desierto: { t: 'Nota del jefe de estación', d: 'Día 412 sin trenes. Sigo vendado contra el sol, sigo esperando en el andén. La pirámide era nuestra estación; la arena se la tragó. Si el tren vuelve, que alguien me avise. — Jefe de estación' },
  montanas: { t: 'Hoja arrancada', d: 'El túnel atravesaba la montaña. Cuando cortamos la savia, el hielo lo cerró y el guardián se quedó dentro con el frío. Dicen que aún vigila la boca del túnel. — Cuadrilla 7' },
  lagos: { t: 'Botella con un mensaje', d: 'El gran puente cruzaba el lago. Lo hundimos a propósito, para que nadie llegara a las Cuevas. Su guardián se quedó abajo, cuidando los pilares. Perdónale si te ataca. — B.' },
  cuevas: { t: 'Placa de la estación final', d: 'AQUÍ TERMINA LA LÍNEA. Bajo esta estación duerme lo que se alimenta de la savia. Nosotros, los guardavías, cortamos la vía para dejarlo sin comida. Quien vuelva a unirla, que sepa lo que hace.' },
};

// Barnabás "Barney" Cobre, el mercader. Saludo según el territorio y lo que va contando según avanzas
export const BARNEY_HI = {
  jungla: '¡Un pionero nuevo! Qué alegría. El último duró tres días… pero tú tienes pinta de durar cuatro. ¿Comprar o vender, amigo?',
  desierto: '¿Otra vez tú? Llegué antes que el tren, no preguntes cómo. Bebe agua, amigo: aquí el sol mata más que los escorpiones.',
  montanas: 'Brrr. Los mineros pagan el cristal de hielo a precio de oro. Y el oro, a precio de nada. Cosas de las fiebres.',
  lagos: 'Cuidado con las nutrias: te roban hasta las ganas de vivir. ¿Has visto el puente hundido? Mejor no preguntes.',
  cuevas: 'Aquí abajo hay alguien que fue mi amigo. Si lo ves… dile que Barney sigue cumpliendo su turno.',
};
export const BARNEY_LORE = [
  { need: 0, t: 'Las balas asustan a los animales, amigo. A los guardianes… solo los enfadan. Úsalas con cabeza.' },
  { need: 0, t: 'Este rifle mío nunca dispara. Es de antes de que existieran las balas.' },
  { need: 1, t: 'Antes por esta línea corría la savia, la energía de la tierra. Mientras corría, los animales estaban en calma. Por eso cada tramo que tiendes calma un poco la zona.' },
  { need: 2, t: 'Los guardianes no son malos. Los pusieron a cuidar la línea… y se quedaron solos demasiado tiempo. Igual que yo.' },
  { need: 3, t: 'La Compañía dice que quiere unir los territorios. Fíjate en sus telegramas, amigo. Nunca hablan de los pueblos. Solo de la estación final.' },
  { need: 4, t: 'Está bien, te lo cuento: yo era guardavías, de los antiguos. La línea no se rompió sola. La rompimos nosotros, a propósito.' },
  { need: 5, t: 'Lo que duerme bajo las Cuevas se alimenta de la savia. Ahora que la línea vuelve a estar entera… ojalá sepas lo que has hecho, amigo.' },
];

// El sheriff de cada estación
export const SHERIFF = {
  jungla: '¿Otro pionero? Mira, chico: aquí la ley soy yo hasta donde llega mi revólver. Más allá de los árboles, la ley la pone el gorila.',
  desierto: 'Cuidado con los del Cañón Rojo. Asaltan los campamentos y desaparecen en la arena. Su jefa es "La Viuda", Rosa Calavera.',
  montanas: 'En la montaña el frío te mata despacio y el Diablo Blanco, deprisa. Si oyes un rugido, no te quedes a mirar.',
  lagos: 'Los forajidos han llegado hasta los lagos. Dicen que buscan algo bajo el agua. Yo solo busco una siesta.',
  cuevas: 'Ni yo bajo ahí, chico. Pero alguien tiene que llevar la placa a la última estación. Suerte.',
};

// "La Viuda" Rosa Calavera, jefa de los Forajidos del Cañón Rojo (en su escondite del Desierto)
export const ROSA = [
  { need: 0, t: '¿Trabajas para Hierro y Vapor? Entonces no sabes qué hay al final de la línea. Yo sí. Y por eso les vuelo los trenes.' },
  { need: 2, t: 'Mis chicos disparan primero y preguntan nunca, lo siento. Pero tú y yo queremos lo mismo: que la Compañía no llegue a las Cuevas.' },
  { need: 4, t: 'Barney te ha contado lo de la savia, ¿verdad? Pues falta lo mejor: la Compañía no quiere la línea. Quiere despertar lo que duerme abajo y venderlo como energía.' },
];

// Lo que dice el Murciélago al caer (el gran giro)
export const FINALE = 'El Murciélago recupera la memoria un instante: "La línea no se rompió sola. La rompimos nosotros. Bajo la estación final hay algo que se alimenta de la savia… y la Compañía quiere volver a conectarla. Dile a Barney… que ya puede descansar."';
