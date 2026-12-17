"use strict";
const { execFileSync } = require("node:child_process");
const path = require("node:path");

for (const [script,...args] of [
  ["presety-miksera"], ["nazwy"], ["katalog"], ["scena"], ["tor-modulow"], ["obejscia"], ["pasek"], ["biblioteka"], ["sceny-fabryczne"], ["media"], ["klip"], ["obraz"], ["ekran"], ["audio-scena"], ["audio-pasma"], ["audio-wejscie"], ["audio-splitter"], ["raster-ui"], ["sceny-obraz"], ["gesty-glitchera"], ["lancuch"], ["trasa"], ["trasa","--rgba8"], ["plansze"], ["szum"], ["obciazenie"], ["program"], ["raster"], ["modulacja"], ["modulacja-ui"], ["efekty-cyfrowe"], ["karty-efektow"]
]) {
  console.log("\n▶",script,...args);
  execFileSync(process.execPath,[path.join(__dirname,script+".cjs"),...args],{stdio:"inherit"});
}
