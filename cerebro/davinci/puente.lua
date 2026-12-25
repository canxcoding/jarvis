--[==[ El puente: se queda dentro de DaVinci Resolve esperando encargos de Jarvis.

La versión gratis de DaVinci no deja que otro programa la maneje desde fuera, pero sí tiene su propia consola,
que entiende Lua. Este archivo vive ahí dentro: mira una carpeta, hace lo que encuentra y deja la respuesta en las
preferencias de Fusion, que es el único sitio donde le dejan escribir.

Se enciende una vez cada vez que abres DaVinci: Workspace > Console, y se pega la línea que te da Jarvis.
]==]
local fu = resolve:Fusion()
local CASA = os.getenv("USERPROFILE") or os.getenv("HOME")
local BUZON = CASA .. [[\.canx-resolve\inbox\]]
local SESION = tostring(os.time())

local function limpio(s)
  s = s:gsub("\\", "\\\\"):gsub('"', '\\"'):gsub("\n", "\\n"):gsub("\r", "\\r"):gsub("\t", "\\t")
  return (s:gsub("%c", function(c) return string.format("\\u%04x", c:byte()) end))
end
local function json(v, hondo)
  hondo = hondo or 0
  local t = type(v)
  if hondo > 25 then return '"..."' end
  if t == "nil" then return "null" elseif t == "boolean" then return tostring(v)
  elseif t == "number" then return (v ~= v or v == math.huge or v == -math.huge) and "null" or tostring(v)
  elseif t == "string" then return '"' .. limpio(v) .. '"'
  elseif t == "table" then
    local n, lista, p = #v, true, {}
    for k in pairs(v) do if type(k) ~= "number" or k < 1 or k > n or k % 1 ~= 0 then lista = false break end end
    if lista then for i = 1, n do p[#p + 1] = json(v[i], hondo + 1) end return "[" .. table.concat(p, ",") .. "]" end
    for k, x in pairs(v) do p[#p + 1] = '"' .. limpio(tostring(k)) .. '":' .. json(x, hondo + 1) end
    return "{" .. table.concat(p, ",") .. "}"
  end
  return '"' .. limpio(tostring(v)) .. '"'
end
local function cuenta(clave, tabla) fu:SetPrefs("Global.Canx." .. clave, json(tabla)) end

local PROGRAMA = resolve:GetProductName() .. " " .. resolve:GetVersionString()
local toca, latido = 1, 0
cuenta("Reply", { session = SESION, id = 0, ok = true, result = "started" })
while true do
  local ahora = os.time()
  if bmd.fileexists(BUZON .. "STOP") then cuenta("Heartbeat", { alive = false, session = SESION, time = ahora }) fu:SavePrefs() break end
  local encargo = BUZON .. SESION .. "_" .. toca .. ".lua"
  if bmd.fileexists(encargo) then
    result = nil
    local antes = bmd.gettime()
    local bien, fallo = pcall(dofile, encargo)
    local r = { session = SESION, id = toca, ok = bien, seconds = bmd.gettime() - antes }
    if bien then r.result = result else r.error = tostring(fallo) end
    cuenta("Reply", r)
    toca = toca + 1
    latido = 0
  end
  if ahora - latido >= 2 then
    cuenta("Heartbeat", { alive = true, session = SESION, next = toca, time = ahora, product = PROGRAMA })
    fu:SavePrefs()
    latido = ahora
  end
  bmd.wait(0.2)
end
