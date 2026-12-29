# Servicios por contratar

Cuentas propias de este proyecto; no se comparte ninguna con otros.

| Servicio | Para qué | Cuenta a nombre de | Paga |
|---|---|---|---|
| GitHub | Código (público) y CI | Por confirmar | Por confirmar |
| DigitalOcean App Platform | API y web | Por confirmar | Por confirmar |
| DigitalOcean PostgreSQL 16 | Base de datos | Por confirmar | Por confirmar |
| DigitalOcean Spaces | Fotos y planos | Por confirmar | Por confirmar |
| Firebase Authentication | Sesiones | Por confirmar | Por confirmar |
| Resend | Enviar avisos y recibir reportes | Por confirmar | Por confirmar |
| Cloudflare | DNS y HTTPS | Por confirmar | Por confirmar |
| Dominio | Panel, PWA y QR | Por confirmar | Por confirmar |

## Antes de publicar
- Crear `cepasi_app` en la base sin superusuario ni `BYPASSRLS`, con su propia contraseña.
- Migrar antes de desplegar la API.
- Limitar el acceso a la base a la aplicación.
- Probar que un respaldo se puede restaurar.
- El dominio del QR no debe cambiar después de imprimir tarjetas.
