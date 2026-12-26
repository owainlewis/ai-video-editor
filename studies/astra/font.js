import inter from "../../styles/cobalt-editorial/fonts/Inter-Variable.woff2";

export async function loadFont() {
  const face = new FontFace("Astra", "url(" + inter + ")", { weight: "100 900" });
  document.fonts.add(await face.load());
}
