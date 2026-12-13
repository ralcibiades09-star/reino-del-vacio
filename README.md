# Duelo de Sombras — duelo online 1 vs 1

Personajes: Espadachín del Vacío, Kunoichi Carmesí y Arquera Mágica.
Se usa la silueta/paleta de tus láminas (retratos y colores); las animaciones salen de los zips
(Martial Hero 2 → Vacío, Samurai → Kunoichi, Huntress 2 → Arquera), recoloreados con `tools/prep_assets.py`.

## Jugar
    npm install
    npm start          # http://localhost:3000   (PORT=8080 npm start para otro puerto)

* **Misma red (LAN):** tu amigo abre `http://TU-IP-LOCAL:3000`.
* **Por Internet:** súbelo a Render/Railway/Fly (comando `npm start`, soporta WebSocket) o usa un túnel
  (`npx cloudflared tunnel --url http://localhost:3000` o ngrok).
* Menú: Partida rápida (emparejamiento automático), Crear sala (código de 4 letras / enlace `?sala=CODIGO`),
  Unirse, Practicar vs CPU.

## Controles
Mover A/D o flechas · Saltar W/↑/Espacio · Ataque J · Especial K · Bloqueo L o S (mantener). Botones táctiles en móvil.
Mejor de 3 rondas, 60 s por ronda.

## Arquitectura
* `game.js` — simulación autoritativa a 60 Hz (daños, proyectiles, rondas, IA del CPU).
* `server.js` — HTTP estático + WebSocket (`ws`), salas, cola de partida rápida, revancha.
* `public/client.js` — entrada, interpolación de snapshots (55 ms), render en canvas, efectos y sonido.
* Ajustar personajes: tabla `CHARS` en `game.js` (vida, velocidad, daño, alcance) y `CH` en `client.js`.

Licencias de los sprites originales: ver los License.txt de cada zip (Huntress 2 es CC0).
