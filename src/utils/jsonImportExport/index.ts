import MD5 from 'crypto-js/md5'
import { formatLocalTime } from '../localTime'

const VERSION = 1 // 当前配置文件版本
const ALLOW_LOW_VERSION = 1 // 最小支持的配置文件版本号
const APPNAME = 'Panel-Next-Config'

export class FormatError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'FormatError'
  }
}

export class ConfigVersionLowError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ConfigVersionLowError'
  }
}

export interface JsonStructure {
  version: number
  appName: 'Panel-Next-Config'
  exportTime: string
  appVersion: string
  icons?: IconGroup[]
  md5: string
}

// 图标
export interface Icon {
  title: string
  sort: number
  icon: Panel.ItemIcon | null
  url: string
  lanUrl: string
  description: string
  openMethod: number
}

// 图标组
export interface IconGroup {
  title: string
  sort: number
  children: Icon[]
}

interface ExportJsonResult {
  addIconsData: (datas: IconGroup[]) => ExportJsonResult
  exportFile: () => void
  string: () => string
}

// 导出数据
export function exportJson(appVersion?: string): ExportJsonResult {
  const jsonData: JsonStructure = {
    version: VERSION,
    appName: APPNAME,
    exportTime: formatLocalTime(new Date()),
    appVersion: appVersion || '',
    md5: '',
  }

  function serialize() {
    jsonData.md5 = checksum(jsonData)
    return JSON.stringify(jsonData)
  }

  return {
    // 添加图标信息
    addIconsData(datas: IconGroup[]) {
      jsonData.icons = datas
      return this
    },

    // 导出json文件
    exportFile() {
      const jsonString = serialize()
      if (jsonString) {
        const blob = new Blob([jsonString], { type: 'application/json' })
        const link = document.createElement('a')
        link.href = URL.createObjectURL(blob)
        link.download = `SunPanel-Data${formatLocalTime(new Date()).slice(0, 16).replace(/\D/g, '')}.sun-panel.json`
        link.click()
        setTimeout(() => URL.revokeObjectURL(link.href), 0)
      }
    },

    // 返回字符串
    string: serialize,
  }
}

export interface ImportJsonResult {
  isPassCheckMd5: () => boolean
  isPassCheckConfigVersionOld: () => boolean // 配置（数据）的版本是否过旧
  isPassCheckConfigVersionNew: () => boolean // 配置（数据）的版本是否过新
  isPassCheckConfigVersionBest: () => boolean // 验证程序的导入版本驱动是否为最佳 当配置文件和驱动版本相等的时候为最佳,否则不匹配过新或者过旧
  jsonStruct: JsonStructure // 根据实际情况提供更具体的类型定义
  hasProperty: (key: string) => boolean
  geticons: () => IconGroup[] // 根据实际情况提供更具体的类型定义
}

// 导入json数据
export function importJsonString(jsonString: string): ImportJsonResult {
  let jsonStruct: JsonStructure
  try {
    jsonStruct = JSON.parse(jsonString)
  }
  catch {
    throw new FormatError('配置文件不是有效的 JSON')
  }
  if (!jsonStruct || !Number.isSafeInteger(jsonStruct.version))
    throw new FormatError('配置缺少整数版本号 version')
  if (jsonStruct.version < ALLOW_LOW_VERSION)
    throw new ConfigVersionLowError('配置版本过旧')
  for (const key of ['appName', 'exportTime', 'appVersion', 'md5'] as const) {
    if (typeof jsonStruct[key] !== 'string')
      throw new FormatError(`配置字段 ${key} 必须是字符串`)
  }
  if (jsonStruct.icons !== undefined) {
    if (!Array.isArray(jsonStruct.icons)) throw new FormatError('icons 必须是分组数组')
    for (const [index, group] of jsonStruct.icons.entries()) {
      if (typeof group?.title !== 'string' || !Array.isArray(group.children))
        throw new FormatError(`icons[${index}] 缺少标题或内容列表`)
      if (group.children.some(item => typeof item?.title !== 'string'))
        throw new FormatError(`icons[${index}] 中有图标缺少标题`)
    }
  }
  const md5 = checksum(jsonStruct)
  return {
    isPassCheckMd5: () => md5 === jsonStruct.md5,
    isPassCheckConfigVersionOld: () => !(jsonStruct.version < VERSION),
    isPassCheckConfigVersionNew: () => !(jsonStruct.version > VERSION),
    isPassCheckConfigVersionBest: () => jsonStruct.version === VERSION,
    jsonStruct,
    hasProperty: (key: string): boolean => {
      return key in jsonStruct
    },
    geticons: (): IconGroup[] => {
      return jsonStruct.icons || []
    },
  }
}

// Keep the existing file format and key order, without a second parse.
function checksum(value: JsonStructure) {
  const copy: Partial<JsonStructure> = { ...value }
  delete copy.md5
  return MD5(JSON.stringify(copy)).toString()
}
