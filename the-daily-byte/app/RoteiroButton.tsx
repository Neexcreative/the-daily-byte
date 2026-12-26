"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { serverText, tr } from "@/lib/i18n";
import { useLang } from "./LangProvider";
import { allowWrite, canPickFolder, pickFolder, savedFolder, writeText, type Folder } from "./saveFolder";

const FILE = "roteiro.md";

/**
 * Pede um roteiro novo para a edição, sem coletar as notícias de novo.
 * Com saveFile, grava o roteiro com fontes em roteiro.md na pasta escolhida (ou oferece baixar).
 */
export default function RoteiroButton({
  date,
  label,
  saveFile,
  ids,
}: {
  date?: string;
  label?: string;
  saveFile?: boolean;
  /** Mantém as notícias escolhidas à mão no roteiro anterior. */
  ids?: string[];
}) {
  const router = useRouter();
  const lang = useLang();
  const t = tr(lang);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [canPick, setCanPick] = useState(false);
  const [folder, setFolder] = useState<Folder>();
  const [download, setDownload] = useState("");

  useEffect(() => {
    if (!saveFile || !canPickFolder()) return;
    setCanPick(true);
    savedFolder().then(setFolder);
  }, [saveFile]);

  useEffect(() => () => void (download && URL.revokeObjectURL(download)), [download]);

  /** Pasta com permissão de escrita, pedida ainda dentro do clique. Sem pasta: undefined. */
  async function writableFolder(): Promise<Folder | undefined> {
    if (!saveFile || !canPick) return undefined;
    try {
      const dir = folder ?? (await pickFolder());
      setFolder(dir);
      return (await allowWrite(dir)) ? dir : undefined;
    } catch {
      // Seletor cancelado ou permissão negada: o roteiro sai mesmo assim, com o botão de baixar.
      return undefined;
    }
  }

  return (
    <span className="run">
      <button
        type="button"
        className="btn"
        disabled={busy}
        onClick={async () => {
          const dir = await writableFolder();
          setBusy(true);
          setMsg("");
          setDownload("");
          try {
            const res = await fetch("/api/roteiro", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ date, ids }),
            });
            const data = (await res.json().catch(() => ({}))) as { error?: string; markdown?: string };
            if (!res.ok) throw new Error(data.error ?? String(res.status));
            if (saveFile && data.markdown) {
              let saved = false;
              if (dir) {
                try {
                  await writeText(dir, FILE, data.markdown);
                  saved = true;
                  setMsg(`${t("Salvo em", "Saved to")} ${dir.name}/${FILE}`);
                } catch (e) {
                  setMsg(`${t("Não consegui salvar", "Couldn't save")}: ${(e as Error).message}`);
                }
              }
              if (!saved) setDownload(URL.createObjectURL(new Blob([data.markdown], { type: "text/markdown" })));
            }
            router.refresh();
          } catch (e) {
            setMsg(`${t("Não deu certo", "It didn't work")}: ${serverText((e as Error).message, lang)}`);
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? t("Escrevendo…", "Writing…") : (label ?? t("Novo roteiro", "New script"))}
      </button>
      {download && (
        <a className="btn" href={download} download={FILE}>
          {t("Baixar", "Download")} {FILE}
        </a>
      )}
      {canPick && (
        <button
          type="button"
          className="btn"
          disabled={busy}
          onClick={() => pickFolder().then(setFolder, () => {})}
          title={t(`Onde o ${FILE} é salvo`, `Where ${FILE} is saved`)}
        >
          {folder ? `${t("Pasta", "Folder")}: ${folder.name} · ${t("trocar", "change")}` : t("Escolher pasta", "Choose folder")}
        </button>
      )}
      {msg && <small className="run-msg">{msg}</small>}
    </span>
  );
}
