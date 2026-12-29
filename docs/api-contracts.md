# Workout Tracker · REST API

Описаны 17 операций из пяти контроллеров. Источники — [код приложения](../src/main/java/notroflguru/workouttracker), [настройки](../src/main/resources/application.properties) и [миграции PostgreSQL](../src/main/resources/db/migration). Примеры JSON иллюстративные.

[Авторизация и профиль](#профиль) · [Упражнения](#упражнения) · [Тренировки](#тренировки) · [Администрирование](#администрирование) · [Ошибки](#ошибки) · [Черновики](#черновики)

## Общие правила

- Все пути указаны от корня сервера. В продакшене это `https://workout.roflguru.ru`, например [GET /api/exercises](https://workout.roflguru.ru/api/exercises).
- Локально доступны [Swagger UI](http://localhost:8080/api/docs) и [схема OpenAPI](http://localhost:8080/v3/api-docs). В [конфигурации продакшена](../deploy/compose.yaml) оба отключены.
- Для запросов с телом задавать `Content-Type: application/json`. В таблицах «—» означает отсутствие тела. Ответы содержат JSON, кроме `204` и возможных отказов Spring Security.
- «Все» допускает анонимный запрос. «JWT» требует роли `USER` или `ADMIN`. Для обеих ролей заголовок имеет вид `Authorization: Bearer <token>`. В разделе администрирования нужна роль `ADMIN`.
- В схемах TypeScript поле с `?` можно пропустить. `null` показан явно. Идентификаторы и параметры пути `{id}` — целые числа Java `Long`. Дата тренировки — календарная строка `YYYY-MM-DD` без времени и часового пояса.
- В таблицах перечислены ошибки конкретных операций. Общие ошибки тела, параметров и доступа собраны [ниже](#ошибки).

## Профиль

| Метод и путь | Доступ | Тело | Успех | Особые ошибки |
|---|---|---|---|---|
| `POST /api/auth/register` | Все | RegisterRequest | 201 AuthResponse | 409 занят логин или email |
| `POST /api/auth/login` | Все | LoginRequest | 200 AuthResponse | 401 неверные данные |
| `GET /api/user/me` | JWT | — | 200 UserResponse | 404 пользователь |
| `PATCH /api/user/me` | JWT | PatchUserRequest | 200 UserResponse | 404 пользователь, 409 занят email |
| `POST /api/user/change-password` | JWT | ChangePasswordRequest | 200 UserResponse | 400 неверный или повторный пароль, 404 пользователь |

```ts
type Role = "USER" | "ADMIN"
type RegisterRequest = {
  login: string
  name?: string | null
  email: string
  password: string
}
type LoginRequest = { identifier: string, password: string }
type PatchUserRequest = { name?: string | null, email?: string | null }
type ChangePasswordRequest = { oldPassword: string, newPassword: string }
type UserResponse = {
  id: number
  login: string
  name: string | null
  email: string
  role: Role
}
type AuthResponse = { token: string, user: UserResponse }
```

Регистрация сразу выдаёт JWT и назначает роль `USER`. При входе `identifier` принимает логин или email. Оба поля входа обязательны и не могут состоять из пробелов. Логин и email нормализуются в нижний регистр, крайние пробелы убираются. Валидация DTO выполняется до нормализации.

| Поле | Ограничения |
|---|---|
| `login` при регистрации | 3–20 символов, только `a-z`, `A-Z`, цифры, `_` и `-` |
| `name` | До 100 символов, крайние пробелы убираются |
| `email` | При регистрации обязателен. Проверка `@Email`, в БД до 255 символов и обязательна точка в домене |
| `password` при регистрации и `newPassword` | 8–100 символов. Нужны строчная и заглавная латинские буквы, цифра и один из `@$!%*?&_`. Допустимы только эти группы символов |
| `oldPassword` | Непустой, должен совпасть с текущим. Новый пароль должен отличаться |

В PATCH можно менять только имя и email. Сервис пропускает отсутствующие, пустые, пробельные и `null` значения, если они прошли валидацию. Очистить имя через `null` нельзя. Смена пароля возвращает профиль без нового токена.

| Операция | Пример тела запроса |
|---|---|
| Регистрация | `{"login":"pavel","email":"pavel@example.com","password":"DemoPass7!"}` |
| Вход | `{"identifier":"pavel","password":"DemoPass7!"}` |
| Изменение профиля | `{"name":"Павел","email":"new@example.com"}` |
| Смена пароля | `{"oldPassword":"DemoPass7!","newPassword":"NewDemo8!"}` |

Пример ответа на вход или регистрацию

```json
{
  "token": "<JWT>",
  "user": {
    "id": 7,
    "login": "pavel",
    "name": null,
    "email": "pavel@example.com",
    "role": "USER"
  }
}
```

## Упражнения

| Метод и путь | Доступ | Тело | Успех | Особые ошибки |
|---|---|---|---|---|
| `GET /api/exercises` | Все | — | 200 ShortExerciseResponse[] | — |
| `GET /api/exercises/{id}` | Все | — | 200 ExerciseResponse | 404 упражнение |
| `GET /api/exercises/name/{name}` | Все | — | 200 ExerciseResponse | 404 упражнение |
| `POST /api/exercises` | JWT | CreateExerciseRequest | 201 ExerciseResponse | 409 занято название |

```ts
type Muscle =
  | "TRICEPS" | "BICEPS" | "FRONT_DELTS" | "SIDE_DELTS" | "BACK_DELTS"
  | "TRAPS" | "RHOMBOIDS" | "LATS" | "CHEST" | "ABS"
  | "QUADRICEPS" | "HAMSTRINGS" | "GLUTES" | "ADDUCTORS" | "CALVES"
  | "SPINAL_ERECTORS" | "BRACHIORADIALIS" | "BRACHIALIS" | "ABDUCTORS" | "FOREARMS"
type CreateExerciseRequest = { name: string, description: string, muscleList: Muscle[] }
type ShortExerciseResponse = { id: number, name: string, muscleList: Muscle[] }
type ExerciseResponse = ShortExerciseResponse & { description: string }
```

Каталог общий. Список отсортирован по названию по возрастанию и не содержит `description`. Поиск и проверка уникальности используют полное название без учёта регистра. Подставлять `encodeURIComponent(name)`, например `/api/exercises/name/Bench%20press`.

Для создания нужны название длиной 5–63 символа, описание длиной 5–255 символов и от 1 до 5 разных мышц. БД проверяет минимум 5 символов после обрезки крайних пробелов в обоих текстовых полях. Использовать верхний регистр из `Muscle`, даже если пример Swagger показывает `Chest`.

```json
{
  "name": "Bench press",
  "description": "Жим штанги лёжа на горизонтальной скамье",
  "muscleList": ["CHEST", "TRICEPS", "FRONT_DELTS"]
}
```

## Тренировки

Все операции требуют JWT. Пользователь, включая администратора, видит и меняет только свои тренировки. Чужой и отсутствующий ID дают одинаковый ответ `404 WORKOUT_NOT_FOUND`.

| Метод и путь | Тело | Успех | Особые ошибки |
|---|---|---|---|
| `GET /api/workouts` | — | 200 ShortWorkoutResponse[] | — |
| `GET /api/workouts/exercises/{exerciseId}/history` | — | 200 ExerciseHistorySet[] | 404 упражнение |
| `GET /api/workouts/{id}` | — | 200 WorkoutResponse | 404 тренировка |
| `POST /api/workouts` | CreateWorkoutRequest | 201 WorkoutResponse | 404 упражнение или пользователь |
| `PATCH /api/workouts/{id}` | PatchWorkoutRequest | 200 WorkoutResponse | 404 тренировка |
| `PUT /api/workouts/{id}` | CreateWorkoutRequest | 200 WorkoutResponse | 404 тренировка или упражнение |
| `DELETE /api/workouts/{id}` | — | 204 без тела | 404 тренировка |

История упражнения содержит по одной строке на подход текущего пользователя. Сначала идут новые тренировки (дата и ID по убыванию), затем подходы в порядке записи. Если подходов нет, возвращается пустой массив. Клиент формирует CSV из всей выборки и вычисляет 1ПМ для жима лёжа, приседа и становой тяги. Отметка выполнения остаётся в локальном черновике.

```ts
type ExerciseHistorySet = {
  workoutId: number, date: string, exerciseOrder: number, setOrder: number,
  weight: number | null, reps: number, rir: string | null
}
```

История возвращает только ID и дату. Сервер не гарантирует порядок списка и не принимает параметры фильтрации или пагинации. Для карточки с подходами нужно запросить тренировку по ID.

### Создание и полная замена

```ts
type CreateWorkoutRequest = {
  date: string
  notes?: string | null
  workoutExerciseRequestList: CreateWorkoutExerciseRequest[]
}
type CreateWorkoutExerciseRequest = {
  exerciseId: number
  exerciseSetRequestList: CreateExerciseSetRequest[]
  orderNumber?: number | null
}
type CreateExerciseSetRequest = {
  weight?: number | null
  reps: number
  rir?: string | null
  orderNumber?: number | null
}
type PatchWorkoutRequest = { date?: string | null, notes?: string | null }
```

| Поле | Правило |
|---|---|
| `date`, `notes` | Для POST и PUT дата обязательна. Заметка до 255 символов |
| Оба массива | Минимум одно упражнение и минимум один подход в каждом упражнении. Элементы `null` запрещены |
| `exerciseId` | Положительный ID существующего упражнения из каталога |
| `reps` | Обязательное целое число больше нуля |
| `weight` | Вес в кг больше нуля, до 17 цифр в целой части и до 2 в дробной. Без веса пропустить или передать `null` |
| `rir` | Повторения в запасе. Строка из 1–2 цифр или диапазон через дефис без пробелов. Границы 0–99, левая ≤ правой. Например, `"0"`, `"2-3"`. Пустая строка недопустима |
| `orderNumber` | Устаревшее поле на обоих уровнях. Если передано число, оно должно быть положительным. Сервер сам нумерует элементы с 1 по позиции в массиве |

Пример тела POST или PUT

```json
{
  "date": "2026-12-25",
  "notes": "Тренировка ног",
  "workoutExerciseRequestList": [
    {
      "exerciseId": 2,
      "exerciseSetRequestList": [
        { "weight": 80, "reps": 8, "rir": "2-3" },
        { "weight": 82.5, "reps": 6 }
      ]
    }
  ]
}
```

### Ответ и редактирование

```ts
type ShortWorkoutResponse = { id: number, date: string }
type WorkoutResponse = ShortWorkoutResponse & {
  notes: string | null
  workoutExerciseResponseList: WorkoutExerciseResponse[]
}
type WorkoutExerciseResponse = {
  id: number
  exerciseId: number
  exerciseName: string
  orderNumber: number
  exerciseSetResponseList: ExerciseSetResponse[]
}
type ExerciseSetResponse = {
  id: number
  weight: number | null
  reps: number
  rir: string | null
  orderNumber: number
}
```

```json
{
  "id": 42,
  "date": "2026-12-25",
  "notes": "Тренировка ног",
  "workoutExerciseResponseList": [
    {
      "id": 81,
      "exerciseId": 2,
      "exerciseName": "Squat",
      "orderNumber": 1,
      "exerciseSetResponseList": [
        { "id": 101, "weight": 80, "reps": 8, "rir": "2-3", "orderNumber": 1 },
        { "id": 102, "weight": 82.5, "reps": 6, "rir": null, "orderNumber": 2 }
      ]
    }
  ]
}
```

- **PATCH** меняет только дату и заметку. Пропущенные поля сохраняются. `{"date":null}` оставляет дату прежней, `{"notes":null}` записывает пустую строку. Пустой объект ничего не меняет.
- **PUT** сохраняет ID тренировки, полностью пересоздаёт упражнения и подходы. Пропущенная заметка станет `null`. Использовать новые вложенные ID из ответа.
- При преобразовании ответа в запрос заменить оба суффикса `ResponseList` на `RequestList`. Для ссылки на каталог брать `exerciseId` (в примере 2). Вложенный `id` (81) обозначает запись внутри тренировки.

## Администрирование

| Метод и путь | Тело | Успех | Особые ошибки |
|---|---|---|---|
| `GET /api/admin/users` | — | 200 Page<AdminUserResponse> | — |
| `PATCH /api/admin/users/{id}/role` | ChangeUserRoleRequest | 200 AdminUserResponse | 404 пользователь, 409 понижение последнего администратора |

```ts
type AdminUserResponse = { id: number, login: string, role: Role }
type ChangeUserRoleRequest = { role: Role }
// Основные поля стандартного ответа Spring Data Page, используемые клиентом
type Page<T> = {
  content: T[]
  number: number
  size: number
  totalElements: number
  totalPages: number
  numberOfElements: number
  first: boolean
  last: boolean
  empty: boolean
}
```

Параметры запроса необязательны. Пример со значениями по умолчанию — `GET /api/admin/users?page=0&size=20&sort=id,asc`. Номер страницы начинается с 0, `size` задаёт размер страницы (максимум 100), `sort` принимает имя свойства и направление `asc` или `desc`. Контроллер отдаёт Spring Data Page напрямую, служебные поля `sort` и `pageable` зависят от сериализации.

Для смены роли передать `{"role":"ADMIN"}` или `{"role":"USER"}`. Поле обязательно.

## Ошибки

[GlobalExceptionHandler](../src/main/java/notroflguru/workouttracker/GlobalExceptionHandler.java) возвращает `ErrorResponse`. Для логики клиента использовать HTTP-статус и `code`. Текст `message` может меняться. Время сервера записано в формате `yyyy-MM-dd HH:mm:ss` без часового пояса.

```ts
type ErrorResponse = {
  code: string
  message: string
  errors?: Record<string, string>
  timestamp: string
}
```

```json
{
  "code": "VALIDATION_FAILED",
  "message": "Request validation failed",
  "errors": {
    "workoutExerciseRequestList[0].exerciseSetRequestList[1].reps": "должно быть больше 0"
  },
  "timestamp": "2026-12-25 18:05:12"
}
```

| HTTP | code | Причина |
|---|---|---|
| 400 | `VALIDATION_FAILED` | Нарушены ограничения DTO. Ключи `errors` — пути к полям с индексами от 0 |
| 400 | `WRONG_JSON_FORMAT` | Нечитаемое тело, неверная дата или значение enum. Подробности в `errors.error` |
| 400 | `WRONG_ID` | Параметр пути не удалось преобразовать в нужный тип |
| 400 | `INVALID_PASSWORD` | Старый пароль неверен или новый совпал со старым |
| 401 | `AUTHENTICATION_FAILED` | Ошибка проверки данных при входе |
| 404 | `USER_NOT_FOUND` | Пользователь отсутствует |
| 404 | `EXERCISE_NOT_FOUND` | Упражнение не найдено, в том числе при записи тренировки |
| 404 | `WORKOUT_NOT_FOUND` | Тренировка отсутствует или принадлежит другому пользователю |
| 404 | `RESOURCE_NOT_FOUND` | Неизвестный путь, если запрос дошёл до обработчика |
| 409 | `USER_ALREADY_EXISTS` | Логин или email занят |
| 409 | `EXERCISE_ALREADY_EXISTS` | Название упражнения занято |
| 409 | `LAST_ADMIN_DEMOTION_FORBIDDEN` | Попытка понизить последнего администратора |
| 400 / 409 / 500 | `DATA_INTEGRITY_VIOLATION` | БД сообщила об обязательном поле / дубликате / другом нарушении |
| 500 | `INTERNAL_SERVER_ERROR` | Непредвиденная ошибка |

**Отказ в доступе.** [JWT-фильтр](../src/main/java/notroflguru/workouttracker/user/security/JwtAuthenticationFilter.java) пропускает запрос с недействительным или истёкшим токеном как анонимный. [Spring Security](../src/main/java/notroflguru/workouttracker/config/SecurityConfig.java) может вернуть 403 ещё до контроллера. Клиенту нужно обрабатывать 401 и 403 даже без JSON. Для обычного пользователя 403 на административном маршруте может означать недостаток прав.

## Черновики

Серверных операций для черновиков и обновления JWT сейчас нет. Срок JWT по умолчанию — 24 часа с момента выдачи. Повторный `POST /api/workouts` может создать дубликат, поскольку API не поддерживает ключ идемпотентности. [Хранение черновиков в веб-клиенте](../frontend/README.md#хранение-данных)
