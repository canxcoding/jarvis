--[==[ El puente con DaVinci Resolve. Corre DENTRO de DaVinci, en su propio Lua, y hace lo que le dejan en una carpeta.

Por qué así: la versión gratis no deja que otro programa entre desde fuera. Dentro sí se puede programar.
  - los encargos llegan como archivos .lua en  ~\.canx-resolve\inbox\<sesión>_<número>.lua   (de uno en uno)
  - la respuesta vuelve en las preferencias de Fusion (Global.Canx), que es lo que este Lua sabe guardar
  - el encargo deja su respuesta en la variable `result`
Desde el 29-12-2026 arranca solo: canx.scriptlib (carpeta Scripts de Fusion) lo enciende al abrir DaVinci.
A mano, por si algún día hiciera falta (Workspace > Console):
  resolve:Fusion():RunScript([[...\Support\Fusion\Scripts\Utility\canx_bridge.lua]])
]==]

local VERSION = 2
local r = resolve or (Resolve and Resolve())
for _ = 1, 600 do -- al abrir, DaVinci tarda un poco en estar listo
  local ok, pm = pcall(function() return r:GetProjectManager() end)
  if ok and pm then break end
  bmd.wait(0.5)
  r = r or (Resolve and Resolve())
end
if not r then return end
resolve = r

local fu = r:Fusion()
local HOME = os.getenv("USERPROFILE") or os.getenv("HOME") or ""
local BARRA = os.getenv("USERPROFILE") and "\\" or "/"
local INBOX = table.concat({ HOME, ".canx-resolve", "inbox", "" }, BARRA)
-- La sesión lleva el segundo y un número al azar: si se encienden dos puentes a la vez, se queda el último que lo escribe.
math.randomseed(os.time() + math.floor(((bmd.gettime and bmd.gettime() or 0) % 1) * 1000000))
local SESSION = tostring(os.time()) .. string.format("%04d", math.random(0, 9999))
fu:SetData("CanxPuente", SESSION)
bmd.wait(1.2)
if fu:GetData("CanxPuente") ~= SESSION then return end
fu:SetData("CanxLatido", os.time())

-- De tabla de Lua a texto JSON
local function esc(s)
  s = s:gsub("\\", "\\\\"):gsub('"', '\\"'):gsub("\n", "\\n"):gsub("\r", "\\r"):gsub("\t", "\\t")
  return (s:gsub("%c", function(c) return string.format("\\u%04x", c:byte()) end))
end
local function enc(v, hondo)
  hondo = hondo or 0
  if hondo > 25 then return '"<demasiado hondo>"' end
  local t = type(v)
  if t == "nil" then return "null"
  elseif t == "boolean" then return tostring(v)
  elseif t == "number" then
    if v ~= v or v == math.huge or v == -math.huge then return "null" end
    return (string.format("%.10g", v))
  elseif t == "string" then return '"' .. esc(v) .. '"'
  elseif t == "table" then
    local n, lista = #v, true
    for k in pairs(v) do if type(k) ~= "number" or k < 1 or k > n or k % 1 ~= 0 then lista = false break end end
    local p = {}
    if lista and n > 0 then
      for i = 1, n do p[#p + 1] = enc(v[i], hondo + 1) end
      return "[" .. table.concat(p, ",") .. "]"
    end
    for k, x in pairs(v) do p[#p + 1] = '"' .. esc(tostring(k)) .. '":' .. enc(x, hondo + 1) end
    if #p == 0 then return "[]" end
    return "{" .. table.concat(p, ",") .. "}"
  end
  return '"' .. esc(tostring(v)) .. '"'
end

local function publica(clave, t) fu:SetPrefs("Global.Canx." .. clave, enc(t)) end
local PROGRAMA = r:GetProductName() .. " " .. r:GetVersionString()
local sigue, latido = 1, 0
local function late(vivo)
  latido = os.time()
  publica("Heartbeat", { alive = vivo, session = SESSION, next = sigue, time = latido, product = PROGRAMA, bridge = VERSION })
  fu:SavePrefs()
end

publica("Reply", { session = SESSION, id = 0, ok = true, result = "encendido" })
while true do
  if fu:GetData("CanxPuente") ~= SESSION then return end -- ha llegado otro más nuevo
  fu:SetData("CanxLatido", os.time())
  if bmd.fileexists(INBOX .. "STOP") then late(false) break end
  local f = INBOX .. SESSION .. "_" .. sigue .. ".lua"
  if bmd.fileexists(f) then
    result = nil
    local t0 = os.clock()
    local ok, err = pcall(dofile, f)
    local dice = { session = SESSION, id = sigue, ok = ok, seconds = os.clock() - t0 }
    if ok then dice.result = result else dice.error = tostring(err) end
    publica("Reply", dice)
    sigue = sigue + 1
    late(true)
  elseif os.time() - latido >= 2 then late(true) end
  bmd.wait(0.15)
end
