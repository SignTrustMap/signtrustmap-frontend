// Comprehensive dataset for Platform & Governance Admin Workspace strictly matching registered documents


export interface SpatialSignRecord {
  id: string
  signCode: string
  signName: string
  lat: number
  lng: number
  headingDeg: number
  direction: string
  roadName: string
  category: string
  verifiedAt: string
  status: 'Verified' | 'Flagged For Review' | 'Stale' | 'Malicious/Deleted'
  confidence: number
}

export interface ExportHistoryRecord {
  id: string
  format: 'GeoJSON (RFC 7946)' | 'ESRI Shapefile (.shp)' | 'CSV' | 'OSM XML'
  region: string
  totalFeatures: number
  fileSize: string
  exportedBy: string
  createdAt: string
}

