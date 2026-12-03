// types/rtd.ts
export type ScenarioType = 'PMF' | 'TH';

export type VillageRawTuple = [
  string, // 0: Kode Titik (P1, P2, ...)
  string, // 1: Nama Desa / Dukuh
  string, // 2: Kecamatan
  number, // 3: Jarak dari bendungan (km)
  number, // 4: Kedalaman maks numerik (m)
  string, // 5: Kelas kedalaman ("> 5", "0 - 5", dll)
  number, // 6: Waktu tiba banjir (jam)
  number, // 7: Waktu puncak (jam)
  number, // 8: Waktu surut (jam)
  number, // 9: Jiwa terdampak kelompok rentan 1
  number, // 10: Jiwa terdampak kelompok rentan 2
  number, // 11: Jiwa terdampak dewasa
  number, // 12: Total jiwa terdampak
  number, // 13: Zona Bahaya (1 atau 2)
  string, // 14: Lokasi Titik Evakuasi
  string, // 15: Kecamatan Evakuasi
  number, // 16: Jarak evakuasi (km)
  number, // 17: Waktu tempuh evakuasi (menit)
  string, // 18: Status
  [number, number] // 19: Koordinat [lat, lng]
];

export interface RtdDataset {
  T: {
    PMF: VillageRawTuple[];
    TH: VillageRawTuple[];
  };
  dam: [number, number];
  geo: GeoJSON.FeatureCollection;
  cells: number[][];
  grid?: Record<string, any>;
}