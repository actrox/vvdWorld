import type { Asset, EntryType } from '@/types'
import linjiangMapUrl from '@/assets/linjiang-investigation-map.png'
import linMoUrl from '@/assets/sample/lin-mo.png'
import blackUmbrellaUrl from '@/assets/sample/black-umbrella.png'
import seventhSchoolUrl from '@/assets/sample/seventh-school.png'
import zhouLanUrl from '@/assets/sample/zhou-lan.png'
import chenDuUrl from '@/assets/sample/chen-du.png'
import schoolRadioRoomUrl from '@/assets/sample/school-radio-room.png'
import fogHarborApartmentUrl from '@/assets/sample/fog-harbor-apartment.png'
import characterPlaceholderUrl from '@/assets/ui/character-placeholder.png'
import locationPlaceholderUrl from '@/assets/placeholders/location.png'
import factionPlaceholderUrl from '@/assets/placeholders/faction.png'
import itemPlaceholderUrl from '@/assets/placeholders/item.png'

export const BUILTIN_ASSET_PATHS = {
  map: '__builtin__/linjiang-investigation-map.png',
  linMo: '__builtin__/sample/lin-mo.png',
  blackUmbrella: '__builtin__/sample/black-umbrella.png',
  seventhSchool: '__builtin__/sample/seventh-school.png',
  zhouLan: '__builtin__/sample/zhou-lan.png',
  chenDu: '__builtin__/sample/chen-du.png',
  schoolRadioRoom: '__builtin__/sample/school-radio-room.png',
  fogHarborApartment: '__builtin__/sample/fog-harbor-apartment.png',
} as const

const builtInSources: Record<string, string> = {
  [BUILTIN_ASSET_PATHS.zhouLan]: zhouLanUrl,
  [BUILTIN_ASSET_PATHS.chenDu]: chenDuUrl,
  [BUILTIN_ASSET_PATHS.schoolRadioRoom]: schoolRadioRoomUrl,
  [BUILTIN_ASSET_PATHS.fogHarborApartment]: fogHarborApartmentUrl,
  [BUILTIN_ASSET_PATHS.map]: linjiangMapUrl,
  [BUILTIN_ASSET_PATHS.linMo]: linMoUrl,
  [BUILTIN_ASSET_PATHS.blackUmbrella]: blackUmbrellaUrl,
  [BUILTIN_ASSET_PATHS.seventhSchool]: seventhSchoolUrl,
}

const entryPlaceholderSources: Record<EntryType, string> = {
  character: characterPlaceholderUrl,
  location: locationPlaceholderUrl,
  region: locationPlaceholderUrl,
  event: locationPlaceholderUrl,
  faction: factionPlaceholderUrl,
  lore: factionPlaceholderUrl,
  item: itemPlaceholderUrl,
  note: itemPlaceholderUrl,
}

const assetDataCache = new Map<string, string>()
export function cacheAssetData(path: string, data: string) {
  assetDataCache.set(path, data)
}
export function cachedAssetData(path: string) {
  return assetDataCache.get(path)
}

export function getEntryPlaceholderSource(type: EntryType): string {
  return entryPlaceholderSources[type]
}

export function resolveAssetSource(asset: Asset | undefined, fallback = ''): string {
  if (!asset) return fallback

  const builtIn = builtInSources[asset.relativePath]
  if (builtIn) return builtIn

  const stored =
    cachedAssetData(asset.relativePath) ??
    localStorage.getItem(`wdworld_asset_${asset.relativePath}`) ??
    localStorage.getItem(`wdworld_asset_${asset.id}`)
  if (!stored) return fallback
  return stored.startsWith('data:') ? stored : `data:${asset.mimeType};base64,${stored}`
}
