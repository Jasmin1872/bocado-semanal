import { useEffect, useState } from "react";
import { getCatalogImage } from "../../offline/catalogImages";
import { catalogImage } from "../data/catalog";

type Props = { kind: "providers" | "dishes"; id: string; version?: string; alt: string; className?: string };

export default function CatalogImage({ kind, id, version, alt, className }: Props) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    let active = true;
    let objectUrl = "";
    setSrc("");
    async function load() {
      const result = await getCatalogImage(kind, id, version);
      if (!active) return;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      objectUrl = result.blob ? URL.createObjectURL(result.blob) : "";
      setSrc(objectUrl || (navigator.onLine ? catalogImage(kind, id) : ""));
    }
    void load();
    window.addEventListener("online", load);
    return () => { active = false; window.removeEventListener("online", load); if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [kind, id, version]);
  return <img src={src || undefined} alt={alt} className={className} />;
}