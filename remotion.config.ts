import { Config } from "@remotion/cli/config";

// Lossless PNG frames prevent JPEG chroma subsampling from blurring UI text, hairlines, and captures.
Config.setVideoImageFormat("png");
Config.setColorSpace("bt709");
Config.setCodec("h264");
// ProRes (YouTube graphic sections and reel masters) takes its own pixel format and no CRF.
if (!process.env.REEL_PRORES) {
  Config.setPixelFormat("yuv420p");
  Config.setCrf(14);
}
Config.setPublicDir("projects");
Config.setEntryPoint("effects/index.ts");
