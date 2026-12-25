import type { Catalog, Character } from './types'
import { mergeCatalog } from './mapping'
import generated from './characters.json'
import manual from './characters.manual.json'

export const allCharacters: Character[] = mergeCatalog(generated as Character[], manual as Character[])
export const catalog: Catalog = new Map(allCharacters.map(c => [c.id, c]))
