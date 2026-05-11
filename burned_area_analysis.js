// Cargar el shapefile como un FeatureCollection
var areaInteres = ee.FeatureCollection('projects/ee1-andreainiguezy/assets/Departamento_Santa_Cruz');

// Nueva colección de Landsat 8 Collection 2
var landsat = ee.ImageCollection('LANDSAT/LC08/C02/T1_L2')
              .filterBounds(areaInteres)  // Filtrar por el área de interés
              .filterDate('2019-01-01', '2019-12-31');  // Ajustar las fechas según el incendio

// Función para calcular NBR con los nuevos nombres de las bandas
function addNBR(image) {
  var nbr = image.normalizedDifference(['SR_B5', 'SR_B7']).rename('NBR');
  return image.addBands(nbr);
}

// Aplicar la función NBR a la colección
var landsatWithNBR = landsat.map(addNBR);

// Seleccionar imágenes antes y después del incendio
var preFireImage = landsatWithNBR.filterDate('2019-01-01', '2019-06-01').median();
var postFireImage = landsatWithNBR.filterDate('2019-06-02', '2019-12-31').median();

// Calcular dNBR (NBR antes - NBR después)
var dNBR = preFireImage.select('NBR').subtract(postFireImage.select('NBR')).rename('dNBR');

// Visualizar el dNBR
Map.addLayer(dNBR.clip(areaInteres), {min: -0.2, max: 0.5, palette: ['white', 'black', 'red']}, 'dNBR');

// Definir la máscara para los píxeles no quemados
var noBurnedMask = dNBR.lte(0.165); // Usar 0.1 como umbral

// Aplicar la máscara a las categorías de quemado
var burnedSevere = dNBR.gt(0.66).updateMask(noBurnedMask.not());  // Quemadura severa
var burnedModerateHigh = dNBR.gt(0.44).and(dNBR.lte(0.66)).updateMask(noBurnedMask.not());  // Quemadura moderada-alta
var burnedModerateLow = dNBR.gt(0.27).and(dNBR.lte(0.44)).updateMask(noBurnedMask.not());  // Quemadura moderada-baja
var burnedLow = dNBR.gt(0.166).and(dNBR.lte(0.27)).updateMask(noBurnedMask.not());  // Quemadura leve

// Visualizar cada clase
Map.addLayer(burnedSevere.clip(areaInteres), {palette: ['darkred'], opacity: 0.7}, 'Área Quemada Severamente');
Map.addLayer(burnedModerateHigh.clip(areaInteres), {palette: ['orange'], opacity: 0.7}, 'Área Quemada Moderada-Alta');
Map.addLayer(burnedModerateLow.clip(areaInteres), {palette: ['yellow'], opacity: 0.7}, 'Área Quemada Moderada-Baja');
Map.addLayer(burnedLow.clip(areaInteres), {palette: ['lightgreen'], opacity: 0.7}, 'Área Quemada Leve');

// Calcular el área en metros cuadrados de las áreas quemadas
var areaSevere = burnedSevere.multiply(ee.Image.pixelArea()).rename('areaSevere');
var areaModerateHigh = burnedModerateHigh.multiply(ee.Image.pixelArea()).rename('areaModerateHigh');
var areaModerateLow = burnedModerateLow.multiply(ee.Image.pixelArea()).rename('areaModerateLow');
var areaLow = burnedLow.multiply(ee.Image.pixelArea()).rename('areaLow');

// Reducir el área dentro del shapefile para cada categoría
var areaBurnedSevere = areaSevere.reduceRegion({
  reducer: ee.Reducer.sum(),
  geometry: areaInteres.geometry(),
  scale: 5000,
  maxPixels: 1e9
});

var areaBurnedModerateHigh = areaModerateHigh.reduceRegion({
  reducer: ee.Reducer.sum(),
  geometry: areaInteres.geometry(),
  scale: 5000,
  maxPixels: 1e9
});

var areaBurnedModerateLow = areaModerateLow.reduceRegion({
  reducer: ee.Reducer.sum(),
  geometry: areaInteres.geometry(),
  scale: 5000,
  maxPixels: 1e9
});

var areaBurnedLow = areaLow.reduceRegion({
  reducer: ee.Reducer.sum(),
  geometry: areaInteres.geometry(),
  scale: 5000,
  maxPixels: 1e9
});

// Convertir el área de metros cuadrados a hectáreas (1 hectárea = 10,000 m²)
var areaBurnedSevereHa = ee.Number(areaBurnedSevere.get('areaSevere')).divide(10000);
var areaBurnedModerateHighHa = ee.Number(areaBurnedModerateHigh.get('areaModerateHigh')).divide(10000);
var areaBurnedModerateLowHa = ee.Number(areaBurnedModerateLow.get('areaModerateLow')).divide(10000);
var areaBurnedLowHa = ee.Number(areaBurnedLow.get('areaLow')).divide(10000);

// Calcular el área total quemada
var totalBurnedAreaHa = areaBurnedSevereHa.add(areaBurnedModerateHighHa)
                                             .add(areaBurnedModerateLowHa)
                                             .add(areaBurnedLowHa);

// Mostrar los resultados
print('Área severamente quemada en hectáreas:', areaBurnedSevereHa);
print('Área quemada moderada-alta en hectáreas:', areaBurnedModerateHighHa);
print('Área quemada moderada-baja en hectáreas:', areaBurnedModerateLowHa);
print('Área quemada leve en hectáreas:', areaBurnedLowHa);
print('Área total quemada en hectáreas:', totalBurnedAreaHa);
