import { build } from "esbuild";
import { mkdir, readFile, writeFile } from "node:fs/promises";

const bundle = async (file) =>
  (
    await build({
      entryPoints: [file],
      bundle: true,
      write: false,
      minify: true,
      legalComments: "inline",
      loader: { ".woff2": "dataurl" },
      define: { "process.env.NODE_ENV": '"production"' },
    })
  ).outputFiles[0].text;

await mkdir("hyperframes/assets", { recursive: true });
await mkdir("preview", { recursive: true });
const gsap = await readFile("node_modules/gsap/dist/gsap.min.js", "utf8");
await writeFile("hyperframes/assets/gsap.min.js", gsap);
const hf = await bundle("hyperframes/animation.js");
await writeFile("hyperframes/assets/animation.js", hf);

const script = (js) => "<script>" + js.replaceAll("</script", "<\\/script") + "</script>";
const standalone = (await readFile("hyperframes/index.html", "utf8"))
  .replace('<script src="assets/gsap.min.js"></script>', () => script(gsap))
  .replace('<script src="assets/animation.js"></script>', () => script(hf));
const viewer = await readFile("viewer.html", "utf8");
const player = await bundle("viewer.jsx");
await writeFile(
  "preview/index.html",
  viewer.replace("<!-- BUNDLE -->", () =>
    script("const hyperframesHTML=" + JSON.stringify(standalone) + ";\n" + player),
  ),
);
