# Tierra de Monstruos

Juego de supervivencia 3D low-poly en el navegador (Three.js 0.160 vía importmap, sin build). Pensado sobre todo para móvil/tablet (controles táctiles), también teclado.

## Visión (notas originales del autor)
Cinco territorios, cada uno con fauna, jefe y moneda propia: Desierto (Momia gigante), Montañas (Yeti), Lagos (Monstruo del Lago), Jungla (Gorila gigante), Cuevas (Murciélago gigante humanoide). Campamento nómada, 1ª/3ª persona, editor de personaje, clases, comprar/vender, clima. Objetivo: conectar los territorios con vías de tren. Multijugador cooperativo más adelante.

## Estado
- Capítulo 1 (Jungla) completo: combate (golpe rápido/cargado, rodar, fijar, arco), monos/panteras/tigres, Gorila con 3 fases, hambre/sed/temperatura/lluvia, 11 recetas, campamento (hoguera, refugio, mesa, empalizada), mercado con jade.
- Añadido después: salto (J) y ataque en caída con onda (esquiva las ondas del Gorila), botón Beber (G), flechas de fuego/veneno (Z cambia munición; quemado/envenenado por tiempo), botellas (agua del río o veneno de plantas venenosas), mejora de armas (nv2 en la mesa con materiales, nv3 en el mercado por 20 jade; bandas visibles), armaduras (piel/cuero/hueso: menos daño, más energía al rodar/saltar, visibles), dormir en el refugio desde las 18:00 (vida y energía llenas, cura veneno/sangrado, gasta algo de comida y agua).
- Territorios (dic. 2026): los 5 hechos como mapas separados unidos por tren. Desierto (oro, calor → turbante, oasis, chacal/serpiente/escorpión, Momia), Montañas (hielo, frío → abrigo, cabra/lobo/oso, Yeti), Lagos (perlas, ahogarse en aguas profundas → flotador, nutria/rana/caimán, Monstruo del Lago en un estanque: se lanza a la orilla y queda aturdido), Cuevas (gemas, oscuridad → antorcha, paredes de roca con pasillo garantizado estación–arena, murciélago/araña/escarabajo, Murciélago gigante volador). Vía al siguiente territorio: vencer al jefe + madera 20, piedra 15, liana 8 y 40 monedas (Mercado › Vías). Cambio de moneda 10→7 (Mercado › Cambio). Viajar = guardar + recargar la página (sessionStorage 'tdm3d-travel').
- Animación del protagonista (dic. 2026): por capas con pesos suaves (andar/reposo, ataque, aire, aterrizaje, voltereta, golpe recibido, sacar arma) y suavizado final por articulación (animHumanoid en models.js). Golpe distinto por arma: tajo (machete/hacha/garrote), estocada (lanza/pala), puñetazo, golpe fuerte a dos manos. La muñeca orienta el arma (wristFor).
- Animación de animales (animCreature): pesos suaves (preparar golpe, salto, golpe soltado, herido, muerte), paso→galope en cuadrúpedos, reposo vivo (mira, olfatea, respira), serpiente que se yergue, escorpión con cola arqueada hacia arriba, rana con lengua, mono que se rasca, muerte con rebote.
- Siguiente: ajustar según pruebas del autor en iPad.

## Código
`src/`: data.js (clases, armas, recetas, criaturas, tienda), biomes.js (territorios, monedas, jefes, vías), world.js (terreno, vegetación instanciada, estación, ruinas), player.js, creatures.js, boss.js, combat.js, survival.js, crafting.js, ui.js, input.js, main.js, save.js (localStorage). `toon.js` = estilo cel-shading (material toon de 2 tonos + contornos de casco invertido: gruesos en criaturas/jefe, finos en árboles/rocas; cielo de caricatura en survival.js). `state.js` = estado compartido (pensado para sincronizar en cooperativo).

## Ejecutar y publicar
- Local: `node server.mjs` → http://localhost:8642 (el panel del navegador de la app no puede servir el Escritorio por sí mismo; lanzar el servidor desde Bash en segundo plano).
- Publicado en GitHub Pages desde `main`: https://ynwgg2zyny-spec.github.io/Tierra-de-Monstruos/
- Subir (commit + push) solo cuando el autor lo pida ("súbelo").
- Antes de cada subida, aumentar el número `?v=N` en index.html (importmap de src/*.js, main.js y style.css), para que el iPad no use archivos antiguos de la caché. Si se añade un archivo nuevo a src/, añadirlo también al importmap.
- El autor no es programador: explicar en español y con pasos sencillos.
