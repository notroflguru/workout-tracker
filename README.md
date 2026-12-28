# Workout Tracker API

**[Открыть Workout Tracker](https://workout.roflguru.ru/)** · [Веб-клиент](frontend/README.md) · [Развёртывание на VPS](deploy/README.md)

REST API для дневника силовых тренировок на Java 17 и Spring Boot 4.1. Пользователь выбирает упражнения из общего каталога и записывает подходы, вес, повторения и RIR (повторения в запасе). У каждого пользователя своя история тренировок.

[Контракты 17 операций](docs/api-contracts.md) · [Код приложения](src/main/java/notroflguru/workouttracker) · [Тесты](src/test/java/notroflguru/workouttracker) · [Миграции PostgreSQL](src/main/resources/db/migration)

## Серверы API

| Окружение | Базовый URL | Проверка без авторизации |
|---|---|---|
| Продакшен | `https://workout.roflguru.ru` | [Каталог упражнений](https://workout.roflguru.ru/api/exercises) |
| Локальная разработка | `http://localhost:8080` | [Swagger UI](http://localhost:8080/api/docs) |

Пути из контрактов уже содержат `/api`. У локального и рабочего серверов отдельные базы данных.

## Как устроен бэкенд

Код сгруппирован по предметным областям. Пример прохождения запроса на запись тренировки — [контроллер Spring MVC](src/main/java/notroflguru/workouttracker/workout/controller/WorkoutController.java) → [сервис](src/main/java/notroflguru/workouttracker/workout/service/WorkoutService.java) → [репозиторий Spring Data JPA](src/main/java/notroflguru/workouttracker/workout/repository/WorkoutRepository.java).

| Область | Поведение API |
|---|---|
| [Аутентификация](src/main/java/notroflguru/workouttracker/user) и [Spring Security](src/main/java/notroflguru/workouttracker/config/SecurityConfig.java) | Вход по логину или почте. JWT выдаётся при регистрации и входе. Права определяются ролями `USER` и `ADMIN`. |
| [Каталог упражнений](src/main/java/notroflguru/workouttracker/exercise) | Чтение публичное. Для добавления упражнения нужна авторизация. Поиск по полному имени игнорирует регистр. |
| [Тренировки](src/main/java/notroflguru/workouttracker/workout) | Поиск учитывает ID владельца. Чужая и отсутствующая тренировки возвращают одинаковый `404`, в том числе для администратора. |
| [Управление ролями](src/main/java/notroflguru/workouttracker/admin) | Администратор может просматривать пользователей постранично и менять роли. Попытка понизить последнего администратора возвращает `409`. |
| [Ошибки](src/main/java/notroflguru/workouttracker/GlobalExceptionHandler.java) | Обработчик возвращает код, сообщение и время. Ошибки валидации содержат пути к полям, включая индексы вложенных подходов. |

## Пример записи тренировки

В `POST /api/workouts` клиент передаёт дату, заметку и упражнения с подходами. Поле `exerciseId` ссылается на общий каталог. Владелец тренировки определяется по JWT.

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

При успехе сервер вернёт `201 Created`, ID тренировки и вложенные записи. Список `GET /api/workouts` содержит только ID и даты. Полная запись доступна через `GET /api/workouts/{id}`.

### Изменение тренировки

- `PATCH` меняет дату и заметку. Отсутствие поля `notes` сохраняет старое значение, явный `null` очищает заметку.
- `PUT` пересоздаёт упражнения и подходы в одной транзакции. При ошибке исходная тренировка сохраняется. ID вложенных записей могут измениться.
- Порядок задаётся положением элементов в массивах. Сервер нумерует упражнения и подходы с единицы. [Ограничения полей и примеры ответов](docs/api-contracts.md#тренировки)

## Тестирование

Интеграционные тесты используют PostgreSQL в Testcontainers. Flyway применяет миграции, а Hibernate сверяет схему с JPA-моделями. [GitHub Actions](.github/workflows/ci.yml) проверяет изменения при каждом push и pull request.

Примеры проверок — [запись тренировок и откат изменений](src/test/java/notroflguru/workouttracker/workout/service/WorkoutServiceTest.java), [доступ к каталогу](src/test/java/notroflguru/workouttracker/exercise/controller/ExerciseControllerSecurityTest.java) и [миграция существующих данных](src/test/java/notroflguru/workouttracker/workout/WorkoutMigrationTest.java).
