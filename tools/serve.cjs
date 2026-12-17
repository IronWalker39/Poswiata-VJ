const http = require("node:http");
const { readFile } = require("node:fs/promises");
const path = require("node:path");
const types = { html: "text/html", js: "text/javascript", css: "text/css", json: "application/json" };
const port = Number(process.env.PORT || 8080);
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    const file = decodeURIComponent(url.pathname.slice(1)) || "index.html";
    if (!/^(?:[\w-]+\.(?:html|css|js)|presets\/fabryczne\.js|tests\/[\w-]+\.(?:html|js)|user-presets\/[\w -]+\.json)$/.test(file)) {
      res.writeHead(404).end();
      return;
    }
    const data = await readFile(path.join(__dirname, "..", file));
    res.writeHead(200, { "Content-Type": types[file.split(".").pop()] + "; charset=utf-8" }).end(data);
  } catch {
    res.writeHead(404).end();
  }
});
server.listen(port, "127.0.0.1", () => console.log("http://127.0.0.1:" + server.address().port));
