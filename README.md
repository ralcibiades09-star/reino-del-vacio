# REINO DEL VACÍO — juego 2D pixel art online

Mundo grande (256×256 tiles = 8192×8192 px, generado por semilla), 2 personajes animados
con tus sprite sheets, combate, habilidades, slimes, chat y multijugador (hasta 16 jugadores).
No necesita instalar nada más que **Node.js 16 o superior**.

## Jugar
    node server.js            # o: npm start
Abre http://localhost:8080 — elige personaje, escribe tu apodo y pulsa JUGAR.

## Jugar con amigos
- **Misma red WiFi:** al arrancar, el servidor imprime `http://192.168.x.x:8080`. Pásales ese enlace.
- **Por Internet (rápido, sin abrir puertos):** con el servidor corriendo, ejecuta
  `cloudflared tunnel --url http://localhost:8080` (o `ngrok http 8080`) y comparte el enlace https que te dé.
- **Servidor 24/7:** sube esta carpeta a Render, Railway, Fly.io o un VPS y ejecuta `node server.js`
  (el puerto se toma de la variable PORT). Usa wss:// automáticamente si la página va por https.
- Todos los jugadores ven el mismo mundo (la semilla la envía el servidor). `SEED=123 node server.js` fija el mapa.

## Controles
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
- `index.html` interfaz (menú, HUD, hotbar, minimapa, chat)   - `game.js` motor del cliente
- `mapgen.js` generador de mapa compartido                      - `server.js` servidor HTTP + WebSocket
- `assets/sword.png|json`, `assets/archer.png|json` sprites recortados de tus hojas (fondo transparente)

## Notas técnicas
El servidor controla vida, daño, slimes y reapariciones; la posición de cada jugador la decide su propio
cliente (suficiente para jugar entre amigos; no es a prueba de tramposos).
El atlas también contiene las 8 direcciones (`view8`) y las animaciones de "estados" aún sin usar.
