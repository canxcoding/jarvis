-- Monta el corte dentro de DaVinci. Jarvis escribe encima de esto una tabla D con los clips y los trozos.
-- Regla: nunca pisa nada. Si el proyecto ya existe lo abre, y cada montaje es una línea de tiempo nueva.
local pm = resolve:GetProjectManager()
local function ajustes(o, t) -- los nombres cambiaron en la versión 21: se prueba el nuevo y, si no, el de antes
  if not pcall(function() assert(o:SetSettings(t)) end) then for k, v in pairs(t) do pcall(function() o:SetSetting(k, v) end) end end
end
local function dato(c, k) local bien, t = pcall(function() return c:GetClipProperty() end) return bien and type(t) == "table" and t[k] or nil end
local function igual(r) return (tostring(r):gsub("\\", "/"):lower()) end
local function redondo(x) return math.floor(x + 0.5) end

local pr = pm:GetCurrentProject()
if not pr or pr:GetName() ~= D.proyecto then
  if pr then
    local vacio = pr:GetTimelineCount() == 0 and #(pr:GetMediaPool():GetRootFolder():GetClipList() or {}) == 0
    if pr:GetName() == "Untitled Project" then
      if not vacio then error("Tienes un proyecto sin guardar en DaVinci. Guardalo y vuelve a pedirmelo.", 0) end
    elseif not pm:SaveProject() then error("DaVinci no me deja guardar el proyecto que tienes abierto. Guardalo y vuelve a pedirmelo.", 0) end
  end
  pr = pm:LoadProject(D.proyecto)
  if not pr then
    pr = pm:CreateProject(D.proyecto)
    if not pr then error("DaVinci no me deja crear el proyecto " .. D.proyecto, 0) end
    ajustes(pr, { timelineFrameRate = tostring(D.fps), timelineResolutionWidth = tostring(D.ancho), timelineResolutionHeight = tostring(D.alto) })
  end
end
local mp = pr:GetMediaPool()
local raiz = mp:GetRootFolder()

-- Lo que ya está importado no se vuelve a importar.
local hay = {}
local function mira(carpeta)
  for _, c in pairs(carpeta:GetClipList() or {}) do local r = dato(c, "File Path") if r and r ~= "" then hay[igual(r)] = c end end
  for _, s in pairs(carpeta:GetSubFolderList() or {}) do mira(s) end
end
mira(raiz)
local function cajon(nombre)
  for _, s in pairs(raiz:GetSubFolderList() or {}) do if s:GetName() == nombre then return s end end
  return mp:AddSubFolder(raiz, nombre)
end
local clip = {}
for _, c in ipairs(D.clips) do
  if not hay[igual(c.ruta)] then
    mp:SetCurrentFolder(cajon(c.cajon))
    local ruta = c.ruta:gsub("/", "\\")
    local sale = mp:ImportMedia({ { FilePath = ruta } })
    if not sale or not sale[1] then sale = mp:ImportMedia({ ruta }) end
    hay[igual(c.ruta)] = sale and sale[1]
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
ajustes(tl, { useCustomSettings = "1", timelineFrameRate = tostring(D.fps), timelineResolutionWidth = tostring(D.ancho), timelineResolutionHeight = tostring(D.alto) })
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
    local p = { mediaPoolItem = clip[t.clip], startFrame = desde, endFrame = desde + math.max(1, redondo(t.n / D.fps * suya)) - 1, trackIndex = pista, recordFrame = principio + redondo(t.en / D.fps * fps) }
    if solo then p.mediaType = 1 end -- los planos recurso van sin su sonido
    piezas[#piezas + 1] = p
  end
  mp:AppendToTimeline(piezas)
end
pon(D.trozos, 1, false)
pon(D.recursos, 2, true)

local function cuantos(pista) return pista <= tl:GetTrackCount("video") and #(tl:GetItemListInTrack("video", pista) or {}) or 0 end
local conColor = 0
if D.look then
  pcall(function() pr:RefreshLUTList() end)
  for pista = 1, math.min(2, tl:GetTrackCount("video")) do
    for _, it in pairs(tl:GetItemListInTrack("video", pista) or {}) do
      local bien, puesto = pcall(function() return it:GetNodeGraph():SetLUT(1, D.look) end)
      if bien and puesto then conColor = conColor + 1 end
    end
  end
end
pm:SaveProject()
result = { linea = nombre, proyecto = D.proyecto, trozos = cuantos(1), recursos = #D.recursos > 0 and cuantos(2) or 0, look = conColor, fps = fps }
