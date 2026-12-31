const http = require("http"), fs = require("fs"), path = require("path"), crypto = require("crypto");
const { PIN1, PIN2, PORT = 8080, DATA_DIR = "/data" } = process.env;
if (!PIN1 || !PIN2) { console.error("Set PIN1 and PIN2 first: fly secrets set PIN1=.... PIN2=...."); process.exit(1); }
const NAMES = { 1: "Jomark", 2: "Maxine" }, PINS = { 1: PIN1, 2: PIN2 };
fs.mkdirSync(DATA_DIR, { recursive: true });
const dbFile = path.join(DATA_DIR, "db.json");
let docs = fs.existsSync(dbFile) ? JSON.parse(fs.readFileSync(dbFile)) : {};
const keyFile = path.join(DATA_DIR, "secret");
if (!fs.existsSync(keyFile)) fs.writeFileSync(keyFile, crypto.randomBytes(32), { mode: 0o600 });
const secret = fs.readFileSync(keyFile);
const sign = n => n + "." + crypto.createHmac("sha256", secret).update(String(n)).digest("hex");
const page = fs.readFileSync(path.join(__dirname, "public", "index.html"));
const fails = new Map();
const send = (res, code, obj) => { res.writeHead(code, { "content-type": "application/json", "cache-control": "no-store" }); res.end(JSON.stringify(obj)); };
const save = () => { fs.writeFileSync(dbFile + ".tmp", JSON.stringify(docs)); fs.renameSync(dbFile + ".tmp", dbFile); };
const body = req => new Promise((ok, no) => {
  let t = "";
  req.on("data", c => { t += c; if (t.length > 5000) req.destroy(); });
  req.on("end", () => { try { ok(JSON.parse(t)); } catch (e) { no(e); } });
});

http.createServer(async (req, res) => {
  try {
    if (req.method === "GET" && req.url === "/") { res.writeHead(200, { "content-type": "text/html; charset=utf-8" }); return res.end(page); }
    if (req.method === "POST" && req.url === "/api/login") {
      const { n, pin } = await body(req);
      const ip = req.headers["fly-client-ip"] || req.socket.remoteAddress, now = Date.now();
      const recent = (fails.get(ip) || []).filter(t => now - t < 15 * 60000);
      if (recent.length >= 8) return send(res, 429, {});
      if (!PINS[n] || String(pin) !== PINS[n]) { fails.set(ip, [...recent, now]); return send(res, 401, {}); }
      return send(res, 200, { token: sign(n) });
    }
    const token = (req.headers.authorization || "").slice(7);
    if (![sign(1), sign(2)].includes(token)) return send(res, 401, {});
    if (req.method === "GET" && req.url === "/api/docs")
      return send(res, 200, { ...docs, "player-1": { name: NAMES[1] }, "player-2": { name: NAMES[2] } });
    if (req.method === "POST" && req.url === "/api/doc") {
      const { id, data } = await body(req);
      if (!/^(config|[a-z][a-z0-9-]{1,200})$/.test(id) || id.startsWith("player-") || typeof data !== "object") return send(res, 400, {});
      docs[id] = data; save(); return send(res, 200, {});
    }
    send(res, 404, {});
  } catch (e) { send(res, 400, {}); }
}).listen(PORT, "0.0.0.0", () => console.log("Quest running on " + PORT));
