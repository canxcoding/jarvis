-- Monta el corte dentro de DaVinci. Jarvis escribe encima de esto una tabla D con los clips y los trozos.
-- Regla: nunca pisa nada. Si el proyecto ya existe lo abre, y cada montaje es una línea de tiempo nueva.
local pm = resolve:GetProjectManager()
local function ajustes(o, t) -- los nombres cambiaron en la versión 21: se prueba el nuevo y, si no, el de antes
  if not pcall(function() assert(o:SetSettings(t)) end) then for k, v in pairs(t) do pcall(function() o:SetSetting(k, v) end) end end
end
local function dato(c, k) local bien, t = pcall(function() return c:GetClipProperty() end) return bien and type(t) == "table" and t[k] or nil end
local function igual(r) return (tostring(r):gsub("\\", "/"):lower()) end
local function redondo(x) return math.floor(x + 0.5) end

local function lista(t) local s = {} for k, v in pairs(t or {}) do if type(k) == "number" and type(v) ~= "number" then s[#s + 1] = v end end return s end

-- 1 · El proyecto. Cada formato tiene el suyo: cambiarle el formato a una línea después de exportar deja DaVinci colgado
local pr = pm:GetCurrentProject()
local function formato(p) local s = p:GetSettings() or {} return tonumber(s.timelineFrameRate) == D.fps and tonumber(s.timelineResolutionWidth) == D.ancho and tonumber(s.timelineResolutionHeight) == D.alto end
local otro = D.proyecto .. " · " .. D.ancho .. "x" .. D.alto .. " a " .. D.fps
local function esta(n) for k, v in pairs(pm:GetProjectListInCurrentFolder() or {}) do if v == n then return true end end end
local function suelta() -- antes de cambiar de proyecto, se guarda el que tienes abierto
  if not pr then return end
  if pr:GetName() == "Untitled Project" then
    if pr:GetTimelineCount() > 0 or #lista(pr:GetMediaPool():GetRootFolder():GetClipList()) > 0 then error("Tienes un proyecto sin guardar en DaVinci. Guardalo y vuelve a pedirmelo.", 0) end
  elseif not pm:SaveProject() then error("DaVinci no me deja guardar el proyecto que tienes abierto. Guardalo y vuelve a pedirmelo.", 0) end
end
local function abre(n)
  if pr and pr:GetName() == n then return pr end
  suelta()
  local p = pm:LoadProject(n)
  if p then return p end
  if esta(n) then error("AVISO", 0) end -- con el aviso de actualizar delante, DaVinci no abre proyectos
  p = pm:CreateProject(n)
  if not p then error("DaVinci no me deja crear el proyecto " .. n, 0) end
  ajustes(p, { timelineFrameRate = tostring(D.fps), timelineResolutionWidth = tostring(D.ancho), timelineResolutionHeight = tostring(D.alto) })
  return p
end
pr = abre(D.proyecto)
if not formato(pr) then pr = abre(otro) end
local mp = pr:GetMediaPool()
local raiz = mp:GetRootFolder()

-- Lo que ya está importado no se vuelve a importar.
local hay = {}
local function mira(carpeta)
  for _, c in ipairs(lista(carpeta:GetClipList())) do local r = dato(c, "File Path") if r and r ~= "" then hay[igual(r)] = c end end
  for _, s in ipairs(lista(carpeta:GetSubFolderList())) do mira(s) end
end
mira(raiz)
local function cajon(nombre)
  for _, s in ipairs(lista(raiz:GetSubFolderList())) do if s:GetName() == nombre then return s end end
  return mp:AddSubFolder(raiz, nombre)
end
local clip = {}
for _, c in ipairs(D.clips) do
  if not hay[igual(c.ruta)] then
    mp:SetCurrentFolder(cajon(c.cajon))
    local ruta = c.ruta:gsub("/", "\\")
    local sale = mp:ImportMedia({ ruta })
    hay[igual(c.ruta)] = lista(sale)[1]
  end
  clip[c.id] = hay[igual(c.ruta)]
  if not clip[c.id] then error("DaVinci no puede abrir " .. c.ruta, 0) end
end

mp:SetCurrentFolder(raiz)
local tl, nombre, n = nil, D.linea, 1
while not tl and n < 40 do
  tl = mp:CreateEmptyTimeline(nombre)
  if not tl then n = n + 1 nombre = D.linea .. " (" .. n .. ")" end
end
if not tl then error("DaVinci no me deja crear la linea de tiempo", 0) end
pr:SetCurrentTimeline(tl)
-- Si el proyecto iba a otra velocidad y no se deja cambiar, los fotogramas se recalculan a la suya.
local fps = D.fps
pcall(function() fps = tonumber((tostring(tl:GetSettings().timelineFrameRate):gsub(" DF", ""))) or fps end)
local principio = tl:GetStartFrame()

local function pon(lista, pista, solo)
  if #lista == 0 then return end
  while tl:GetTrackCount("video") < pista do if not tl:AddTrack("video") then break end end
  local piezas = {}
  for _, t in ipairs(lista) do
    local suya = tonumber(dato(clip[t.clip], "FPS")) or fps
    local desde = redondo(t.de * suya)
    local p = { mediaPoolItem = clip[t.clip], startFrame = desde, endFrame = desde + math.max(1, redondo(t.n / D.fps * suya)), -- el último no se incluye
      trackIndex = pista, recordFrame = principio + redondo(t.en / D.fps * fps) }
    if solo then p.mediaType = 1 end -- los planos recurso van sin su sonido
    piezas[#piezas + 1] = p
  end
  mp:AppendToTimeline(piezas)
end
pon(D.trozos, 1, false)
pon(D.recursos, 2, true)

local function cuantos(pista) return pista <= tl:GetTrackCount("video") and #lista(tl:GetItemListInTrack("video", pista)) or 0 end
local conColor = 0
if D.look then
  pcall(function() pr:RefreshLUTList() end)
  for pista = 1, math.min(2, tl:GetTrackCount("video")) do
    for _, it in ipairs(lista(tl:GetItemListInTrack("video", pista))) do
      local bien, puesto = pcall(function() return it:GetNodeGraph():SetLUT(1, D.look) end)
      if bien and puesto then conColor = conColor + 1 end
    end
  end
end
pm:SaveProject()
result = { linea = nombre, proyecto = pr:GetName(), trozos = cuantos(1), recursos = #D.recursos > 0 and cuantos(2) or 0, look = conColor, fps = fps }
