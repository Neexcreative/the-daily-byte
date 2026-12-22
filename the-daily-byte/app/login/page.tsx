"use client";

import { useActionState } from "react";
import { tr } from "@/lib/i18n";
import { useLang } from "../LangProvider";
import LangSwitch from "../LangSwitch";
import { login } from "./actions";

export default function LoginPage() {
  const [error, action, pending] = useActionState(login, "");
  const t = tr(useLang());
  return (
    <main className="login-page s-red grid-bg">
      <form className="login" action={action}>
        <h1 style={{ margin: 0, lineHeight: 0 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/logo.png" alt="The Daily Byte" width={180} height={180} />
        </h1>
        <p className="sub">{t("Área privada · informação com fonte", "Private area · sourced information")}</p>
        <input name="password" type="password" placeholder={t("Senha", "Password")} aria-label={t("Senha", "Password")} autoFocus required autoComplete="current-password" />
        {error && <p className="err">{error}</p>}
        <button className="btn solid" disabled={pending}>{pending ? t("Entrando...", "Signing in...") : t("Entrar", "Sign in")}</button>
        <LangSwitch />
      </form>
    </main>
  );
}
