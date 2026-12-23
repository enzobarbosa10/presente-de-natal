import { ImageResponse } from "next/og";
import { getPublicPresent } from "@/server/presents";

export const alt = "Árvore de Memórias: um presente de Natal";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Imagem da pré-visualização quando o link é compartilhado (WhatsApp, Instagram etc.). */
export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await getPublicPresent(id);
  const recipient = data?.present.recipientName ?? "você";
  const creator = data?.present.creatorName;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 28,
          background: "radial-gradient(circle at 50% 30%, #17332c 0%, #091714 70%)",
          color: "#f4ecd8",
          fontFamily: "serif",
        }}
      >
        <svg width="96" height="96" viewBox="0 0 24 24">
          <path
            d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7-6.2-3.7-6.2 3.7 1.6-7L2 9.2l7.1-.6z"
            fill="#ecd9a7"
          />
        </svg>
        <div style={{ fontSize: 34, letterSpacing: 8, color: "#c9a85a", textTransform: "uppercase" }}>
          Árvore de Memórias
        </div>
        <div style={{ fontSize: 76, fontWeight: 700, textAlign: "center", maxWidth: 1000 }}>
          {`Um presente para ${recipient}`}
        </div>
        {creator ? <div style={{ fontSize: 38, color: "#a9bfb4" }}>{`com carinho, ${creator}`}</div> : null}
      </div>
    ),
    size,
  );
}
