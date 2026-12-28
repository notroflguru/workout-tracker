# Workout Tracker на VPS

[Рабочий сайт](https://workout.roflguru.ru/) размещён на VPS Time-Host с Ubuntu 24.04, 1 vCPU, 2 ГБ памяти и 20 ГБ SSD. Запись `A` для `workout` в зоне `roflguru.ru` указывает на IPv4 сервера. При переносе на другой VPS обновите эту запись.

## Что запущено

В каталоге `/opt/workout` на сервере работает проект Docker Compose `workout`. Его конфигурация хранится в [compose.yaml](compose.yaml) и [Caddyfile](Caddyfile).

| Сервис | Назначение |
|---|---|
| `web` | Caddy перенаправляет HTTP на HTTPS, обновляет сертификат, раздаёт `dist/` и проксирует `/api/*` на `app:8080`. |
| `app` | Запускает `app.jar` на Java 17 с профилем `prod`. При старте Flyway применяет миграции. |
| `postgres` | Хранит базу `workout_tracker` в томе `workout_database`. |

Наружу опубликованы только порты контейнера `web` (80 и 443). Серверный файл `/opt/workout/.env` содержит `POSTGRES_PASSWORD`, `JWT_SECRET`, `INITIAL_ADMIN_LOGIN`, `INITIAL_ADMIN_EMAIL` и `INITIAL_ADMIN_PASSWORD`. Сохраняйте его при обновлении. Не копируйте в репозиторий.

## Обновление приложения

Сборка выполняется на компьютере разработчика. В PowerShell из корня проекта выполните команды по очереди. При ошибке остановитесь. Вместо `user@host` укажите SSH-подключение с доступом к Docker и каталогу приложения. Если ключ не выбран в конфигурации SSH, добавьте к `scp` параметр `-i путь_к_ключу`.

```powershell
./mvnw.cmd clean package -DskipTests
npm.cmd --prefix frontend ci
npm.cmd --prefix frontend run build
$jar = (Get-Item target/workout-tracker-*.jar).Name
tar.exe -cf target/release.tar -C deploy compose.yaml Caddyfile -C ../target $jar -C ../frontend dist
scp target/release.tar user@host:/opt/workout/release.tar
```

На VPS перед обновлением сохраните резервную копию. Скопируйте её за пределы сервера. Автоматическое резервное копирование пока не настроено.

```sh
cd /opt/workout
umask 077
docker compose exec -T postgres pg_dump -U postgres -Fc workout_tracker > "workout-$(date +%Y%m%d-%H%M%S).dump"
```

После успешного копирования выполните на VPS следующий блок. Во время перезапуска сайт будет кратковременно недоступен. Команда `docker compose down -v` удаляет тома с базой и сертификатами, поэтому для обновления её не используйте.

```sh
set -e
cd /opt/workout
next=$(mktemp -d /opt/workout/release.XXXXXX)
tar -xf release.tar -C "$next"
docker compose --env-file .env -f "$next/compose.yaml" config -q
chmod -R a+rX "$next/dist"
chmod 644 "$next"/workout-tracker-*.jar "$next/compose.yaml" "$next/Caddyfile"
docker compose stop web app
mv dist "dist-$(date +%Y%m%d-%H%M%S)"
mv "$next/dist" .
mv "$next"/workout-tracker-*.jar app.jar
mv "$next/compose.yaml" "$next/Caddyfile" .
rmdir "$next"
docker compose up -d --force-recreate --no-deps app web
docker compose ps
docker compose logs --tail 30 app web
```

После запуска Spring Boot проверьте главную страницу и каталог. Оба запроса должны вернуть HTTP 200.

```sh
curl -fsS -o /dev/null -w '%{http_code}\n' https://workout.roflguru.ru/
curl -fsS -o /dev/null -w '%{http_code}\n' https://workout.roflguru.ru/api/exercises
```
