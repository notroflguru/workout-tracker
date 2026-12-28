import { useEffect, useId, useState, type ComponentProps } from "react";
import { api, ApiError, type Session, type User } from "./model";
import { Eye, EyeOff, LogOut } from "lucide-react";
const rule =
  "Пароль от 8 до 100 символов. Используйте заглавные и строчные латинские буквы, цифры и спецсимволы @$!%*?&_.";
function PasswordField(props: ComponentProps<"input">) {
  const [visible, setVisible] = useState(false);
  const id = useId();
  return (
    <div className="password-field">
      <label htmlFor={id}>
        {props.name === "password" ? "Пароль" : "Новый пароль"}
      </label>
      <div>
        <input {...props} id={id} type={visible ? "text" : "password"} />
        {props.name === "password" && (
          <button
            type="button"
            aria-label={visible ? "Скрыть пароль" : "Показать пароль"}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setVisible((value) => !value)}
          >
            {visible ? <EyeOff /> : <Eye />}
          </button>
        )}
      </div>
    </div>
  );
}
function NewPassword({ name }: { name: "password" | "newPassword" }) {
  const [invalid, setInvalid] = useState(false);
  const id = useId();
  return (
    <>
      <PasswordField
        required
        name={name}
        autoComplete="new-password"
        pattern="(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[@$!%*?&_])[A-Za-z0-9@$!%*?&_]{8,100}"
        aria-invalid={invalid}
        aria-describedby={invalid ? id + "-error " + id : id}
        onInvalid={(e) => {
          e.preventDefault();
          setInvalid(true);
          e.currentTarget.focus();
        }}
        onChange={(e) => {
          if (e.currentTarget.validity.valid) setInvalid(false);
        }}
      />
      {invalid && (
        <p className="password-error" id={id + "-error"} role="alert">
          Введён недопустимый пароль
        </p>
      )}
      <small id={id} className="password-rule">
        {rule}
      </small>
    </>
  );
}
function message(e: unknown) {
  return e instanceof TypeError ? "Нет связи с сервером" : (e as Error).message;
}
export function Auth({
  reason,
  login,
}: {
  reason: string;
  login: (s: Session) => void;
}) {
  const [register, toggle] = useState(false),
    [busy, wait] = useState(false),
    [error, warn] = useState(reason);
  return (
    <form
      key={String(register)}
      onSubmit={async (e) => {
        e.preventDefault();
        const body = Object.fromEntries(new FormData(e.currentTarget));
        wait(true);
        try {
          login(
            await api<Session>(
              register ? "auth/register" : "auth/login",
              null,
              "POST",
              body,
            ),
          );
        } catch (e) {
          warn(
            e instanceof ApiError && e.status === 401
              ? "Неверный логин или пароль"
              : message(e),
          );
        } finally {
          wait(false);
        }
      }}
    >
      <h2>{register ? "Регистрация" : "Вход в tracker"}</h2>
      {register ? (
        <>
          <label>
            Логин
            <input
              name="login"
              autoComplete="username"
              required
              pattern="[A-Za-z0-9_\-]{3,20}"
              title="3–20 символов, латиница, цифры, дефис или подчёркивание"
            />
          </label>
          <label>
            Почта
            <input type="email" autoComplete="email" required name="email" />
          </label>
        </>
      ) : (
        <label>
          Логин или почта
          <input name="identifier" autoComplete="username" required />
        </label>
      )}
      {register ? (
        <NewPassword name="password" />
      ) : (
        <PasswordField
          required
          name="password"
          autoComplete="current-password"
        />
      )}
      {error && <p role="alert">{error}</p>}
      <button disabled={busy} className="primary full">
        {register ? "Зарегистрироваться" : "Войти"}
      </button>
      <button
        type="button"
        className="link full"
        onClick={() => {
          toggle(!register);
          warn("");
        }}
      >
        {register ? "Уже есть аккаунт" : "Создать аккаунт"}
      </button>
      <small>
        Гостевые записи останутся в этом браузере отдельно от аккаунта.
      </small>
    </form>
  );
}
type Props = {
  session: Session;
  login: (s: Session | null) => void;
  expired: () => void;
};
export function Account({ session, login, expired }: Props) {
  const [info, msg] = useState(""),
    [busy, wait] = useState(false);
  function fail(e: unknown) {
    if (e instanceof ApiError && [401, 403].includes(e.status)) expired();
    else msg(message(e));
  }
  useEffect(() => {
    let live = true;
    api<User>("user/me", session)
      .then((user) => {
        if (live && JSON.stringify(user) !== JSON.stringify(session.user))
          login({ ...session, user });
      })
      .catch((e) => {
        if (live) fail(e);
      });
    return () => {
      live = false;
    };
  }, [session.token]);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget,
      body = Object.fromEntries(new FormData(form)),
      pwd = "newPassword" in body;
    wait(true);
    try {
      const user = await api<User>(
        pwd ? "user/change-password" : "user/me",
        session,
        pwd ? "POST" : "PATCH",
        body,
      );
      login({ ...session, user });
      if (pwd) form.reset();
      msg(pwd ? "Пароль обновлён" : "Профиль обновлён");
    } catch (e) {
      fail(e);
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <section className="panel">
        <div className="between">
          <h2>{session.user.login}</h2>
          <button className="danger" onClick={() => login(null)}>
            <LogOut />
            Выйти
          </button>
        </div>
        <form key={session.user.email + session.user.name} onSubmit={submit}>
          <label>
            Имя
            <input
              name="name"
              defaultValue={session.user.name ?? ""}
              maxLength={100}
            />
          </label>
          <label>
            Почта
            <input
              name="email"
              type="email"
              required
              defaultValue={session.user.email}
            />
          </label>
          <button disabled={busy} className="primary">
            Сохранить
          </button>
        </form>
      </section>
      <section className="panel">
        <form onSubmit={submit}>
          <h2>Смена пароля</h2>
          <label>
            Текущий пароль
            <input
              name="oldPassword"
              type="password"
              required
              autoComplete="current-password"
            />
          </label>
          <NewPassword name="newPassword" />
          <button className="primary" disabled={busy}>
            Обновить пароль
          </button>
        </form>
      </section>
      {info && (
        <div role="status" className="alert">
          {info}
          <button onClick={() => msg("")}>OK</button>
        </div>
      )}
    </>
  );
}
