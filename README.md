# REINO DEL VACÍO — juego 2D pixel art online

Mundo grande (256×256 tiles = 8192×8192 px, generado por semilla), 2 personajes animados
con tus sprite sheets, combate, habilidades, slimes, chat y multijugador (hasta 16 jugadores).
No necesita instalar nada más que **Node.js 16 o superior**.

## Jugar
    node server.js            # o: npm start
Abre http://localhost:8080 — menú principal: elige **RPG** (`rpg.html`) o **1 vs 1** (`pelea.html`).

## Jugar con amigos
- **Misma red WiFi:** al arrancar, el servidor imprime `http://192.168.x.x:8080`. Pásales ese enlace.
- **Por Internet (rápido, sin abrir puertos):** con el servidor corriendo, ejecuta
  `cloudflared tunnel --url http://localhost:8080` (o `ngrok http 8080`) y comparte el enlace https que te dé.
- **Servidor 24/7:** sube esta carpeta a Render, Railway, Fly.io o un VPS y ejecuta `node server.js`
  (el puerto se toma de la variable PORT). Usa wss:// automáticamente si la página va por https.
- Todos los jugadores ven el mismo mundo (la semilla la envía el servidor). `SEED=123 node server.js` fija el mapa.

## Controles
**Cambiar controles:** en el RPG pulsa el botón ⌨ (menú principal o esquina inferior derecha) o la tecla **C**; en la Arena 1 vs 1 usa «⌨ CONTROLES» o el botón ⌨ durante el combate. Haz clic en una casilla, pulsa la nueva tecla (ESC cancela, SUPR vacía) y se guarda solo en tu navegador. «RESTAURAR» vuelve a los valores originales. Las tablas de abajo muestran los controles por defecto.

| Tecla | Acción |
|---|---|
| WASD / flechas | mover (SHIFT = correr) |
| J o clic izq. | atacar (combo; clic apunta al cursor) |
| K | saltar (J en el aire = ataque aéreo) |
| ESPACIO | esquivar (invulnerable un instante) |
| L | patada (espadachín) |
| U | contraataque |
| 1 2 3 4 | habilidades |
| R | habilidad definitiva |
| ENTER | chat · H ayuda · M sonido |

Espadachín: 1 Corte circular · 2 Corte en cruz · 3 Onda de ki · 4 Teletransporte · R Espada del Vacío
Arquera: 1 Flecha mágica · 2 Lluvia de flechas · 3 Teletransporte · 4 Arco divino · R Flecha del Destino

## Estructura
- `index.html` menú principal (RPG / 1 vs 1)   - `rpg.html` interfaz del RPG (menú, HUD, hotbar, minimapa, chat)   - `pelea.html` arena 1 vs 1   - `game.js` motor del cliente   - `controls.js` menú para reasignar teclas
- `mapgen.js` generador de mapa compartido                      - `server.js` servidor HTTP + WebSocket
- `assets/sword.png|json`, `assets/archer.png|json` sprites recortados de tus hojas (fondo transparente)

## Notas técnicas
El servidor controla vida, daño, slimes y reapariciones; la posición de cada jugador la decide su propio
cliente (suficiente para jugar entre amigos; no es a prueba de tramposos).
El atlas también contiene las 8 direcciones (`view8`) y las animaciones de "estados" aún sin usar.

## Si la página está en Netlify (o hosting estático)
Netlify no puede ejecutar `server.js`. Sube **toda la carpeta** a Render.com (Web Service gratis, Build: vacío,
Start: `node server.js`) y juega desde la URL que te dé Render: página y servidor quedan juntos.
Si prefieres dejar la página en Netlify, usa el servidor de Render así: `https://TU-SITIO.netlify.app/?server=TU-APP.onrender.com`
(o escríbelo en "Servidor (avanzado)").

## NUEVO: Arena de Pelea 1 vs 1 (estilo Street Fighter)
Con el servidor corriendo abre **http://localhost:8080/pelea.html** (o desde el menú principal) (archivo único `pelea.html`, usa los mismos sprites de `assets/`).
- Modos: 1 jugador vs CPU, o 2 jugadores en el mismo teclado. Mejor de 3 rondas, 60 s por ronda.
- J1: A/D mover · W saltar · S bloquear · F puño · G patada · H especial (20 energía) · T súper (100 energía)
- J2: ←/→ mover · ↑ saltar · ↓ bloquear · K puño · L patada · O especial · P súper
- ENTER = revancha · ESC = menú. La energía sube al golpear, al recibir golpes y con el tiempo.

### Pelea ONLINE 1 vs 1
En `pelea.html` hay tres opciones online (escribe tu apodo y elige personaje en la columna JUGADOR 1):
- **PARTIDA RÁPIDA**: te empareja con quien esté buscando rival.
- **CREAR SALA**: te da un código de 4 letras y un enlace (`pelea.html?sala=ABCD`) para pasarle a tu amigo.
- **UNIRSE**: escribe el código (o abre el enlace y entra solo).
Cómo funciona: el creador de la sala es el *anfitrión* y simula el combate; el invitado envía sus teclas y recibe el estado
(30 veces/seg). El servidor (`server.js`) solo empareja y reenvía, por eso el invitado nota el ping como retraso al controlar.
Si el anfitrión cierra o minimiza la pestaña, la partida se detiene. Para alojar fuera: igual que el juego (Render, etc.),
o `pelea.html?server=TU-APP.onrender.com` si la página está en otro hosting.

### Poses de ESTADOS (espadachín)
`assets/sword.png/json` ahora incluye `hurt`, `crouch`, `aura`, `down1` y `down2`, recortadas de tu atlas original.
En `pelea.html`: herido = `hurt` · bloqueo = `crouch` · cargar el súper = `aura` · K.O. = `hurt` en el aire y luego `down1` → `down2`.
La arquera no trae estas poses en su hoja, así que mantiene los efectos provisionales (parpadeo, bloqueo con escudo, caída rotada).

## NUEVO: combate estilo King of Fighters + efectos pixel-art (pelea.html)
Cada personaje ataca distinto, solo con **puño, patada y un súper**:
- **Espadachín:** golpes cuerpo a cuerpo con estela de espada. Puño ×3 encadena (el tercero lanza al aire), la patada es lanzador. **Súper:** tajo de área (corto alcance, más daño).
- **Arquera:** sus golpes son **flechas**. Puño ×3 = flecha, flecha, ráfaga de 3 que lanza al aire; patada = flecha pesada; en el aire dispara en diagonal. **Súper:** lluvia de flechas que cruza toda la pantalla.
- **Estilo pixel art de los 90:** los personajes se convierten a baja resolución real (≈48 px de alto, paleta limitada, contorno oscuro) y se dibujan en cuadrícula de 2×2 px, sin giros ni escalados suaves; el fondo usa colores reducidos con tramado (dithering). Los sprites de la arena están en `assets/*_px.png|json` (el RPG sigue usando los originales).
- **Abanico (nueva):** guerrera con abanicos, alcance medio. Puño ×3 encadena (el tercero, una danza de abanicos, lanza al aire), patada = corte carmesí. **Súper:** Tormenta de Abanicos alrededor de ella. Sus sprites están en `assets/fan.png` y `assets/fan.json`.
- **Combos:** cualquier golpe que conecte se puede cancelar en súper. La energía (POW) sube al golpear y al recibir golpes. Contador de "N HITS".
- **Dash / esquive:** doble toque ←/→ o tecla de dash (R / I). Hacia atrás es un salto con invulnerabilidad corta.
- **Físicas:** lanzamientos con juggle, rebote, derribo, levantarse invulnerable, empuje en la esquina.
- **Sensación de golpe:** hit-stop, sacudida, destello blanco, squash & stretch, respiración, inclinación al moverse, estela del arma, contorno en los personajes.
- **Efectos pixel procedurales:** chispas, polvo corto, explosiones por capas, ondas de choque, tornado de fuego, flechas con estela, post-imágenes.
- **Súper:** congelado con pantalla roja + nombre del ataque, zoom de cámara, 6 impactos y explosión final. K.O. en cámara lenta, "READY / GO!".
- **Celular:** botones PUÑO, PATADA, SÚPER, SALTO, ESCUDO y DASH. En el menú toca **🎮 BOTONES** (o el botón ⌨ durante la pelea) para **arrastrar cada botón, cambiar su tamaño y la transparencia**; se guarda por orientación (vertical/horizontal) en tu navegador. RESTAURAR vuelve a lo original. Para probarlo en PC: `pelea.html?touch=1`.
- Todo funciona también online.
