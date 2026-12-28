export const BASEMAPS = {
  map: {
    label: "Map",
    hint: "Standard street map",
    url: "/api/map/tiles/street/{z}/{x}/{y}.png",
    attribution: '&copy; <a href="https://www.tomtom.com/legal/" target="_blank" rel="noreferrer">TomTom</a>',
  },
  detailed: {
    label: "Detailed",
    hint: "OpenStreetMap with more local and rural detail",
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  },
  satellite: {
    label: "Satellite",
    hint: "Satellite imagery",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attribution: "Tiles &copy; Esri",
  },
};
