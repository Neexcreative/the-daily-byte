"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { tr } from "@/lib/i18n";
import { getLang } from "@/lib/lang";
import { COOKIE, checkPassword, cookieOptions, makeToken } from "@/lib/auth";

export async function login(_prev: string, formData: FormData): Promise<string> {
  const pw = String(formData.get("password") ?? "");
  if (!checkPassword(pw)) return tr(await getLang())("Senha incorreta.", "Wrong password.");
  const jar = await cookies();
  jar.set(COOKIE, makeToken(), cookieOptions);
  redirect("/");
}

export async function logout(): Promise<void> {
  const jar = await cookies();
  jar.delete(COOKIE);
  redirect("/login");
}
