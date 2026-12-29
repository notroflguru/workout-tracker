import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { preview } from "vite";
import { readFile } from "node:fs/promises";
const seed = JSON.parse(await readFile("src/seed.json", "utf8"));
const server = await preview({
  preview: { port: 4189, strictPort: true, host: "127.0.0.1" },
});
let browser;
try {
  browser = await chromium.launch({
    channel: process.env.CHROME_CHANNEL || "chrome",
  });
  const ctx = await browser.newContext({
    viewport: { width: 360, height: 780 },
    isMobile: true,
    hasTouch: true,
  });
  const p = await ctx.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(5000);
  const button = (name) => p.getByRole("button", { name, exact: true });
  const click = (name) => button(name).click();
  const field = (name) => p.getByLabel(name, { exact: true });
  const saved = () =>
    p.getByText("Сохранено на устройстве", { exact: true }).waitFor();
  const fit = async () =>
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "horizontal overflow",
    );
  const url = "http://127.0.0.1:4189";
  await p.clock.setFixedTime(new Date(2026, 11, 29, 12));
  await p.goto(url);
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  const cells = p.locator(".days button");
  async function checkMonth(title, first, last, count) {
    await p.getByRole("heading", { name: title }).waitFor();
    assert.equal(await cells.count(), count);
    assert.equal(await cells.first().getAttribute("data-date"), first);
    assert.equal(await cells.last().getAttribute("data-date"), last);
  }
  await checkMonth("Декабрь 2026", "2026-11-30", "2027-01-03", 35);
  await click("Следующий месяц");
  await checkMonth("Январь 2027", "2026-12-28", "2027-01-31", 35);
  await click("Следующий месяц");
  await checkMonth("Февраль 2027", "2027-02-01", "2027-02-28", 28);
  for (let i = 0; i < 3; i++) await click("Предыдущий месяц");
  await checkMonth("Ноябрь 2026", "2026-10-26", "2026-12-06", 42);
  await click("Следующий месяц");
  await click("Профиль");
  await click("Пн–Пт");
  await p.reload();
  await checkMonth("Декабрь 2026", "2026-11-30", "2027-01-01", 25);
  await p.clock.setFixedTime(new Date());
  await click("Профиль");
  await click("Пн–Вс");
  await click("Главная");
  for (const width of [320, 360, 393, 768, 820, 1280, 360]) {
    await p.setViewportSize({ width, height: 780 });
    await fit();
    if ([360, 1280].includes(width))
      await p.screenshot({ path: "dist/" + width + ".png" });
  }
  await click("Начать тренировку");
  await click("Добавить упражнение");
  const icons = p.locator("dialog .row img.exercise-icon");
  async function checkIcons(count) {
    await icons.nth(count - 1).waitFor();
    return icons.evaluateAll(async (images) => {
      await Promise.all(images.map((img) => img.decode()));
      return images.map((img) => img.currentSrc);
    });
  }
  assert.equal(new Set(await checkIcons(seed.length)).size, seed.length);
  await fit();
  await p.locator("dialog .row").first().click();
  await field("weight 1").fill("52,5");
  await field("reps 1").fill("8");
  await field("rir 1").fill("1-2");
  await field("Подход 1 выполнен").check();
  await click("Подход");
  assert.equal(await field("Подход 2 выполнен").isChecked(), false);
  assert.equal(await p.locator(".set.done").count(), 1);
  await p.locator(".set.done").getByText("1ПМ ≈ 65.5 кг").waitFor();
  await field("reps 2").fill("6");
  await saved();
  await fit();
  await p.screenshot({ path: "dist/editor.png" });
  await ctx.setOffline(true);
  await p.reload();
  await click("Продолжить");
  assert.equal(await field("reps 2").inputValue(), "6");
  assert.equal(await field("Подход 1 выполнен").isChecked(), true);
  await field("Подход 1 выполнен").uncheck();
  assert.equal(await p.locator(".set.done").count(), 0);
  await click("Завершить тренировку");
  await p.locator(".details p").filter({ hasText: /52.5 кг × 6/ }).waitFor();
  await click("Главная");
  await click("Упражнения");
  await p.locator(".row").first().click();
  const history = p.locator(".exercise-history");
  await history.getByText("65.5", { exact: true }).waitFor();
  assert.equal(await history.locator("tbody tr").count(), 2);
  const downloading = p.waitForEvent("download");
  await click("Скачать CSV");
  const csv = await readFile(await (await downloading).path(), "utf8");
  assert.match(csv, /52.5;8;1-2;65.5/);
  assert.match(csv, /52[.]5;6;1-2;62[.]2/);
  await click("Закрыть");
  await click("Главная");
  const visit = p.locator(".days .visited");
  await visit.waitFor();
  const visitedDate = await visit.getAttribute("data-date");
  await visit.click();
  assert.equal(await field("Дата начала").inputValue(), visitedDate);
  assert.equal(await field("Дата окончания").inputValue(), visitedDate);
  await field("Дата окончания").fill("2000-01-01");
  await p.getByText("Дата начала позже даты окончания").waitFor();
  await field("Дата начала").fill("");
  await p.getByText("За этот период нет тренировок").waitFor();
  await click("Сбросить");
  await p.locator(".line .set-group").filter({ hasText: "52.5 кг 1x8 1x6" }).waitFor();
  assert.equal(await p.getByText(/RIR/).count(), 0);
  await click("Новая тренировка");
  await click("Добавить упражнение");
  await p.locator("dialog .row").first().click();
  await p.locator(".previous .set-group").filter({ hasText: "52.5 кг 1x8 1x6" }).waitFor();
  assert.equal(await field("reps 1").inputValue(), "");
  const copy = p.getByRole("button", { name: /Скопировать подходы/ });
  await copy.click();
  await saved();
  await p.reload();
  await click("Продолжить");
  assert.equal(await field("weight 1").inputValue(), "52.5");
  assert.equal(await field("reps 1").inputValue(), "8");
  assert.equal(await field("reps 2").inputValue(), "6");
  assert.equal(await field("rir 1").inputValue(), "");
  assert.equal(await field("rir 2").inputValue(), "");
  await field("rir 2").fill("3");
  p.once("dialog", (d) => d.dismiss());
  await copy.click();
  assert.equal(await field("rir 2").inputValue(), "3");
  p.once("dialog", (d) => d.accept());
  await copy.click();
  assert.equal(await field("rir 2").inputValue(), "");
  assert.equal(await p.locator('input[aria-label^="reps "]').count(), 2);
  p.once("dialog", (d) => d.accept());
  await click("Удалить черновик");
  await click("История");
  await p.locator(".entry").click();
  await p
    .getByText(/RIR 1-2/)
    .first()
    .waitFor();
  await click("Редактировать");
  await field("reps 1").fill("10");
  await saved();
  await ctx.setOffline(false);
  await click("Главная");
  console.log("Offline PWA, guest edit and draft recovery OK");
  const user = {
    id: 1,
    login: "pavel",
    email: "pavel@example.com",
    name: "Павел",
    role: "ADMIN",
  };
  let posts = 0,
    body,
    token = "first",
    workout;
  await ctx.route("**/api/**", async (route) => {
    const req = route.request(),
      path = new URL(req.url()).pathname;
    const send = (json, status = 200) => route.fulfill({ status, json });
    if (path === "/api/auth/login" || path === "/api/auth/register")
      return send({ user, token }, path.endsWith("login") ? 200 : 201);
    if (path === "/api/exercises") {
      const extra = [
        "Leg Press",
        "Reverse Fly (Machine)",
        "Seated Row (Machine)",
        "Back Extension",
        "Chest fly (elbow pads)",
        "Lat Pulldown (Machine)",
        "Lat pulldown (alternative machine)",
      ];
      return send([...seed, ...extra.map((name, i) => ({
        id: 13 + i, name, muscleList: [],
      }))]);
    }
    if (req.headers().authorization !== "Bearer " + token)
      return route.fulfill({ status: 403 });
    if (path === "/api/workouts/exercises/1/history")
      return send([{workoutId: 2, date: "2026-12-25", exerciseOrder: 1, setOrder: 1, weight: 80, reps: 1, rir: null}]);
    if (path === "/api/workouts/2" && req.method() === "GET")
      return send(workout);
    if (path === "/api/workouts" && req.method() === "GET") {
      const params = new URL(req.url()).searchParams;
      const from = params.get("from"), to = params.get("to");
      if (!workout || (from && workout.date < from) || (to && workout.date > to))
        return send([]);
      return send([{ id: 2, date: workout.date }]);
    }
    if (path === "/api/workouts" && req.method() === "POST") {
      posts++;
      if (posts === 1) {
        token = "second";
        return route.fulfill({ status: 403 });
      }
      body = req.postDataJSON();
      workout = {
        id: 2,
        date: body.date,
        notes: body.notes,
        workoutExerciseResponseList: [
          {
            id: 3,
            exerciseId: 1,
            exerciseName: seed[0].name,
            orderNumber: 1,
            exerciseSetResponseList: [
              {
                id: 4,
                orderNumber: 1,
                ...body.workoutExerciseRequestList[0].exerciseSetRequestList[0],
              },
            ],
          },
        ],
      };
      return send(workout, 201);
    }
    if (path === "/api/workouts/2" && req.method() === "PATCH") {
      const patch = req.postDataJSON();
      if ("workoutExerciseRequestList" in patch)
        errors.push("Unexpected items in PATCH");
      workout = { ...workout, ...patch };
      return send(workout);
    }
    if (path === "/api/workouts/2" && req.method() === "PUT") {
      workout.workoutExerciseResponseList[0].exerciseSetResponseList[0].reps =
        req.postDataJSON().workoutExerciseRequestList[0].exerciseSetRequestList[0].reps;
      return send(workout);
    }
    if (path === "/api/workouts/2" && req.method() === "DELETE") {
      workout = null;
      return route.fulfill({ status: 204 });
    }
    if (path === "/api/user/me") return send(user);
    errors.push(req.method() + " " + path);
    return route.abort();
  });
  async function login(register = false) {
    const dialog = p.locator("dialog");
    if (register) {
      await click("Создать аккаунт");
      await field("Почта").fill(user.email);
    }
    await field(register ? "Логин" : "Логин или почта").fill(user.login);
    if (register) {
      await field("Пароль").fill("abc");
      await dialog.locator("button.primary").click();
      await dialog.getByText("Введён недопустимый пароль").waitFor();
      assert.equal(await dialog.getByText(/Пароль от 8/).count(), 1);
      assert.equal(await field("Пароль").getAttribute("aria-invalid"), "true");
    }
    const testPassword = "Aa1!" + crypto.randomUUID().replaceAll("-", "");
    await field("Пароль").fill(testPassword);
    assert.equal(await field("Пароль").getAttribute("type"), "password");
    await click("Показать пароль");
    assert.equal(await field("Пароль").getAttribute("type"), "text");
    assert.equal(await field("Пароль").inputValue(), testPassword);
    await click("Скрыть пароль");
    assert.equal(await field("Пароль").getAttribute("type"), "password");
    assert.equal(await field("Пароль").inputValue(), testPassword);
    assert.equal(await dialog.locator(".password-error").count(), 0);
    await dialog.locator("button.primary").click();
    await dialog.waitFor({ state: "hidden" });
  }
  await button("Войти").first().click();
  await login(true);
  await button("Павел").waitFor();
  user.name = "  ";
  await button("Начать тренировку").waitFor();
  await click("Новая тренировка");
  await click("Добавить упражнение");
  const sources = await checkIcons(19);
  assert.equal(new Set(sources).size, 18);
  assert.equal(sources[6], sources[16]);
  assert.notEqual(sources[17], sources[18]);
  await fit();
  await p.locator("dialog .row").first().click();
  await field("reps 1").fill("12");
  await saved();
  await click("Завершить тренировку");
  await login();
  await button("pavel").waitFor();
  assert.equal(await field("reps 1").inputValue(), "12");
  await click("Завершить тренировку");
  await button("Редактировать").waitFor();
  assert.equal(posts, 2);
  assert.deepEqual(body.workoutExerciseRequestList, [
    {
      exerciseId: 1,
      exerciseSetRequestList: [{ weight: null, reps: 12, rir: null }],
    },
  ]);
  await click("Редактировать");
  await p.locator("textarea").fill("Отлично");
  await click("Сохранить изменения");
  await p.getByText("Отлично", { exact: true }).waitFor();
  await click("Редактировать");
  await field("reps 1").fill("15");
  await click("Сохранить изменения");
  await p.getByText(/15 повт/).waitFor();
  p.once("dialog", (d) => d.accept());
  await click("Удалить");
  await p.getByText("Здесь пока пусто").waitFor();
  assert.equal(workout, null);
  console.log("PATCH, PUT and DELETE OK");
  await click("Главная");
  await button("Начать тренировку").waitFor();
  workout = {
    id: 2,
    date: "2026-12-25",
    workoutExerciseResponseList: [
      ["Bench press", 80, [5, 5, 5, 5]],
      ["Chest fly", 55, [9, 9, 8]],
      ["Hammer curl", 16, [9, 8, 7]],
      ["Squat", 100, [5]],
      ["Pull-up", null, [5]],
    ].map(([exerciseName, weight, reps], i) => ({
      exerciseName,
      exerciseId: i + 1,
      id: i,
      exerciseSetResponseList: reps.map((r, j) => ({
        id: j,
        weight,
        reps: r,
        rir: "2",
      })),
    })),
  };
  await p.reload();
  await click("История");
  await p.locator(".entry strong").filter({ hasText: "пятница" }).waitFor();
  await field("Дата начала").fill("2026-12-25");
  const filtered = p.waitForResponse("**/api/workouts?from=2026-12-25&to=2026-12-25");
  await field("Дата окончания").fill("2026-12-25");
  await filtered;
  await p.locator(".entry").waitFor();
  await field("Дата начала").fill("");
  await field("Дата окончания").fill("2026-12-24");
  await p.getByText("За этот период нет тренировок").waitFor();
  await click("Сбросить");
  await p.locator(".entry .set-group").first().waitFor();
  assert.deepEqual(
    (await p.locator(".entry .set-group").allTextContents()).map(s => s.trim()),
    ["80 кг 4x5", "55 кг 2x9 1x8", "16 кг 1x9 1x8 1x7", "100 кг 1x5", "1x5"],
  );
  await fit();
  await p.screenshot({ path: "dist/history.png" });
  for (const width of [320, 390, 768]) {
    await p.setViewportSize({ width, height: 780 });
    await fit();
    const offsets = await p.locator(".entry .load").evaluateAll((weights) =>
      weights.map((weight) => weight.getBoundingClientRect().left),
    );
    assert.equal(new Set(offsets).size, 1);
  }
  await p.setViewportSize({ width: 360, height: 780 });
  await click("Новая тренировка");
  await field("Дата").fill("2026-12-26");
  await click("Добавить упражнение");
  await p.locator("dialog .row").first().click();
  await p.locator(".previous .set-group").filter({ hasText: "80 кг 4x5" }).waitFor();
  await copy.click();
  assert.equal(await field("weight 4").inputValue(), "80");
  assert.equal(await field("reps 4").inputValue(), "5");
  assert.equal(await field("rir 4").inputValue(), "");
  await fit();
  await p.screenshot({ path: "dist/previous.png" });
  await click("История · Bench press");
  await history.getByText("1ПМ, кг").waitFor();
  assert.equal(await history.locator("tbody b").textContent(), "80");
  await click("Закрыть");
  await field("Дата").fill("2026-12-24");
  await p.locator(".previous").waitFor({ state: "detached" });
  await click("Профиль");
  assert.equal(await p.getByText("Пользователи").count(), 0);
  await click("Выйти");
  await click("Продолжить");
  assert.equal(await field("reps 1").inputValue(), "10");
  assert.deepEqual(errors, []);
  console.log(
    "Registration, account isolation, expired token, retry and POST body OK",
  );
} finally {
  await browser?.close();
  await server.close();
}
