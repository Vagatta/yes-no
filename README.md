# Entre nosotros · Juego para dos

Un juego web privado para que dos personas se conozcan: 1.000 cartas en cinco niveles, eventos, correo secreto y dinámicas de adivinanza. Solo para adultos (+18).

## Cómo funciona

1. Una persona crea una sala y comparte el enlace o el código.
2. La otra entra desde su propio móvil u ordenador.
3. Ambos responden en secreto; las respuestas se revelan a la vez.
4. En modo progresivo el nivel sube cada cinco cartas; en modo libre se puede elegir cualquier nivel y dinámica en cualquier momento.

## Desarrollo local

Para la versión actual, usa Node 22+, `npm ci` y `node test-vercel.mjs --preview`.
Abre http://127.0.0.1:8092/ en dos perfiles distintos. Las salas viven en memoria.
Ejecuta `node test-vercel.mjs` para probar las partidas sin tocar producción.

### Versión clásica PHP (300 cartas, sin eventos)

Requisitos: PHP 8.2+ (XAMPP vale). No hace falta base de datos para probar: sin configurar MySQL las salas se guardan en archivos temporales.

```bash
php -S 127.0.0.1:8091
# abrir http://127.0.0.1:8091/
```

Prueba automatizada de la lógica de salas (requiere Node.js y el servidor arrancado):

```bash
node test.mjs
```

## Vercel + Upstash Redis

En Storage del proyecto conectar Upstash Redis al entorno Production y volver a desplegar.
La función Node.js admite `KV_REST_API_URL` y `KV_REST_API_TOKEN`, o
`UPSTASH_REDIS_REST_URL` y `UPSTASH_REDIS_REST_TOKEN`. No incluir valores en Git.
Las salas caducan tras 24 horas sin escrituras. `node test-vercel.mjs` prueba la API
con un servidor REST local simulado, no con la base de producción.

## Hosting PHP con MySQL

Definir estas variables de entorno en el servidor:

| Variable | Ejemplo |
|---|---|
| `ENTRE_DSN` | `mysql:host=localhost;dbname=entre;charset=utf8mb4` |
| `ENTRE_USER` | usuario de la base de datos |
| `ENTRE_PASSWORD` | contraseña |

La tabla `entre_rooms` se crea sola en la primera partida. Servir con HTTPS para que las cookies de sesión sean seguras.
