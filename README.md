# Workout Tracker

Backend-приложение для ведения тренировок.

## Стек

- Java 17
- Spring Boot 4.1
- Spring Web MVC
- Spring Data JPA
- PostgreSQL
- Flyway
- Spring Security
- JWT
- OpenAPI / Swagger
- Maven

## Возможности

- регистрация и авторизация пользователей;
- JWT-аутентификация;
- роли пользователей;
- каталог упражнений;
- создание, редактирование, просмотр и удаление тренировок;
- автоматическое применение Flyway-миграций.

## Требования

- Java 17+
- Docker и Docker Compose;
- Maven или Maven Wrapper.

## Настройка

Скопируйте пример переменных окружения:

```bash
copy .env.example .env
```

Для Linux/macOS:

```bash
cp .env.example .env
```

Измените значения в `.env`.

## Запуск через Docker Compose

Для сборки и запуска PostgreSQL и Spring Boot приложения:

```bash
docker compose up --build -d
```

Команда автоматически:
- собирает Java-приложение с помощью Maven;
- запускает PostgreSQL;
- ожидает готовности базы данных;
- запускает Spring Boot приложение;
- применяет Flyway-миграции.

Проверить состояние контейнеров:

```bash
docker compose ps
```

Посмотреть логи приложения:

```bash
docker compose logs -f app
```

Посмотреть логи PostgreSQL:

```bash
docker compose logs -f postgres
```

После запуска:

- API: http://localhost:8080
- Swagger UI: http://localhost:8080/api/docs
- OpenAPI JSON: http://localhost:8080/v3/api-docs
- PostgreSQL: localhost:5432

## Сборка

```bash
mvnw.cmd clean package
```

## Тесты

Для интеграционных тестов нужен запущенный Docker. Testcontainers поднимает один
временный PostgreSQL на тестовую JVM. Flyway применяет миграции, затем Hibernate
проверяет схему в режиме `validate`. Локальная БД, Docker Compose и файл `.env`
для запуска тестов не требуются.

```bash
mvnw.cmd test
```

Тестовый профиль использует настройки из:

```text
src/test/resources/application-test.properties
```

## API-документация

После запуска приложения:

- Swagger UI: http://localhost:8080/api/docs
- OpenAPI JSON: http://localhost:8080/v3/api-docs

## Основные endpoint’ы

### Авторизация

```text
POST /api/auth/register
POST /api/auth/login
```

### Пользователи
```text
GET /api/user/me
PATCH /api/user/me
```

### Упражнения

```text
GET  /api/exercises
GET  /api/exercises/{id}
GET  /api/exercises/name/{name}
POST /api/exercises
```

### Тренировки

```text
POST   /api/workouts
GET    /api/workouts/{id}
GET    /api/workouts
PATCH  /api/workouts/{id}
PUT    /api/workouts/{id}
DELETE /api/workouts/{id}
```

#### Создание и замена тренировки

Для `POST /api/workouts` и `PUT /api/workouts/{id}` передавайте упражнения и
подходы в порядке выполнения. Пример тела запроса

```json
{
  "date": "2026-11-20",
  "notes": "Тренировка ног",
  "workoutExerciseRequestList": [
    {
      "exerciseId": 2,
      "exerciseSetRequestList": [
        { "weight": 80, "reps": 8, "rir": "2-3" },
        { "weight": 85.5, "reps": 6, "rir": "1" }
      ]
    }
  ]
}
```

- Сервер присваивает `orderNumber` с 1 по позиции в каждом массиве. В ответе
  поле сохраняется. Во входном JSON оно устарело. Если клиент передаёт
  положительные номера, они не влияют на порядок. Ноль и отрицательные номера
  приводят к HTTP 400.
- Оба массива обязательны, должны содержать хотя бы один элемент и не допускают
  элементов `null`. Число повторений должно быть целым и положительным.
- Вес в кг необязателен. Если указан, он должен быть положительным, максимум
  17 цифр до запятой и 2 после. Для подхода без веса пропустите поле или передайте `null`.
- `rir` необязателен. Допустима строка с числом от 0 до 99 или диапазоном
  с нижней границей не больше верхней, например `"0"`, `"2-3"`.
- Заметка ограничена 255 символами. Это ограничение действует и для `PATCH`.
- `PUT` полностью заменяет упражнения и подходы. Их идентификаторы могут измениться.
  Если замена завершается ошибкой, исходная тренировка сохраняется.

### Админ-панель

```text
GET /api/admin/users
PATCH /api/admin/users/{id}/role
```

Для защищённых endpoint’ов передавайте JWT:

```text
Authorization: Bearer <token>
```

## Миграции базы данных

Миграции находятся в:

```text
src/main/resources/db/migration
```

Используется Flyway. При запуске приложения миграции применяются автоматически.

Основные миграции:

- `V1__init.sql` — создание таблиц;
- `V1_1__seed_data.sql` — начальные упражнения и мышцы.
- `V1_2__add_sql_constraints.sql` — ограничения для пользователей и упражнений;
- `V1_4__workout_integrity.sql` — ограничения для тренировок и подходов, индексы
  по пользователю и дате тренировки, а также по идентификатору упражнения.

При обновлении до V1_4 миграция перенумерует упражнения внутри каждой тренировки
и подходы внутри каждого упражнения с 1, без пропусков. При одинаковых старых
номерах первым идёт элемент с меньшим ID. Перед обновлением проверьте старые
значения веса, повторений, RIR и длину заметок. Если они нарушают новые ограничения,
PostgreSQL откатит миграцию. Исправьте данные и повторите запуск.

## Структура проекта

```text
src/main/java/notroflguru/workouttracker
├── admin
├── config
├── bootstrap
├── exercise
├── user
├── workout
├── dto
├── GlobalExceptionHandler.java
└── WorkoutTrackerApplication.java
```

## Переменные окружения

| Переменная               | Назначение                      |
|--------------------------|---------------------------------|
| `APP_PORT`               | внешний порт приложения         |
| `POSTGRES_DB`            | имя базы данных                 |
| `POSTGRES_USER`          | пользователь PostgreSQL         |
| `POSTGRES_PASSWORD`      | пароль PostgreSQL               |
| `POSTGRES_PORT`          | внешний порт PostgreSQL         |
| `SPRING_PROFILES_ACTIVE` | активный профиль Spring         |
| `JWT_SECRET`             | секрет для подписи JWT          |
| `JWT_EXPIRATION_MS`      | время жизни JWT в миллисекундах |
| `INITIAL_ADMIN_LOGIN`    | логин для админа                |
| `INITIAL_ADMIN_PASSWORD` | пароль для админа               |
| `INITIAL_ADMIN_EMAIL`    | почта для админа                |

## Остановка

Остановить и удалить контейнеры:

```bash
docker compose down
```

Для удаления базы вместе с volume:

```bash
docker compose down -v
```

Команда `down -v` удаляет данные PostgreSQL.
