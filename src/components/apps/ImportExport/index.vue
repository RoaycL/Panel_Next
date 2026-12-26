<script setup lang="ts">
import { onMounted, ref } from 'vue'
import type { UploadFileInfo } from 'naive-ui'
import { NAlert, NButton, NCheckbox, NCheckboxGroup, NDivider, NSpace, NUpload, useMessage } from 'naive-ui'
import { RoundCardModal, SvgIcon } from '@/components/common'
import type { IconGroup, ImportJsonResult } from '@/utils/jsonImportExport'
import { ConfigVersionLowError, FormatError, exportJson, importJsonString } from '@/utils/jsonImportExport'
import { get as getAbout } from '@/api/system/about'
import { edit as addGroup, getList as getGroupList } from '@/api/panel/itemIconGroup'
import { addMultiple as addMultipleIcons, getListByGroupId } from '@/api/panel/itemIcon'

import { useAuthStore } from '@/store/modules/auth'
import { t } from '@/locales'
import BrowserBookmarks from './BrowserBookmarks.vue'

interface ItemGroup extends Panel.ItemIconGroup {
  items?: Panel.ItemInfo[]
}

const ms = useMessage()
const browserBusy = ref(false)

const auth = useAuthStore()
const importWarning = ref<string[]>([])
const importRoundModalShow = ref(false)
const exportRoundModalShow = ref(false)
const loading = ref(false)
const uploadLoading = ref(false)
const version = ref('') // 当前软件版本

const importObj = ref<ImportJsonResult | null>(null)
const checkedItems = ref(['icons'])

async function importIcons(groups: IconGroup[], current: () => boolean) {
  for (const [index, { title, sort, children }] of groups.entries()) {
    if (!current()) throw new Error('登录已切换，导入中止')
    // A queued group has no ID for its children. Never report it as imported.
    const group = await addGroup<Panel.ItemIconGroup>({ title, sort }, false)
    const id = group.data?.id
    if (group.code !== 0 || !id)
      throw new Error(`第 ${index + 1} 组未确认创建，请核对已有分组`)
    for (let offset = 0; offset < children.length; offset += 50) {
      if (!current()) throw new Error('登录已切换，导入中止')
      const batch = children.slice(offset, offset + 50).map(({ title, sort, icon, url, lanUrl, description, openMethod }) =>
        ({ title, sort, icon, url, lanUrl, description, openMethod, itemIconGroupId: id }))
      const result = await addMultipleIcons(batch)
      if (result.code !== 0 || result.queued)
        throw new Error(`第 ${index + 1} 组从第 ${offset + 1} 项起未确认导入，请核对已保存的内容`)
    }
  }
}

async function exportIcons(current: () => boolean): Promise<IconGroup[]> {
  const result = await getGroupList<Common.ListResponse<ItemGroup[]>>(true)
  if (!current() || result.code !== 0 || !Array.isArray(result.data?.list))
    throw new Error('读取分组失败，已取消导出')
  // Promise.all preserves the server order even on old per-group APIs.
  return Promise.all(result.data.list.map(async (group, index) => {
    let items = group.items
    if (items === undefined && group.id) {
      const response = await getListByGroupId<Common.ListResponse<Panel.ItemInfo[]>>(group.id)
      if (response.code === 0) items = response.data?.list
    }
    if (!Array.isArray(items)) throw new Error(`第 ${index + 1} 组读取失败，已取消导出`)
    return {
      title: group.title ?? '',
      sort: group.sort ?? 99999,
      children: items.map(item => ({
        icon: item.icon, title: item.title, url: item.url, sort: item.sort ?? 99999,
        lanUrl: item.lanUrl ?? '', description: item.description ?? '', openMethod: item.openMethod ?? 1,
      })),
    }
  }))
}

onMounted(() => {
  interface Version {
    versionName: string
    versionCode: number
  }

  getAbout<Version>().then((res) => {
    if (res.code === 0)
      version.value = res.data.versionName
  })
})

async function handleFileChange({ file }: { file: UploadFileInfo }) {
  if (!file.file || uploadLoading.value || loading.value) return
  uploadLoading.value = true
  importObj.value = null
  importWarning.value = []
  try {
    const parsed = importJsonString(await file.file.text())
    if (!parsed.isPassCheckMd5()) importWarning.value.push(t('apps.exportImport.fileModified'))
    if (!parsed.isPassCheckConfigVersionOld()) importWarning.value.push(t('apps.exportImport.warnConfigFileLow'))
    if (!parsed.isPassCheckConfigVersionNew()) importWarning.value.push(t('apps.exportImport.softwareVersionLow'))
    if (!parsed.hasProperty('icons')) throw new FormatError('配置文件没有 icons 分组')
    importObj.value = parsed
    importRoundModalShow.value = true
  }
  catch (error) {
    if (error instanceof ConfigVersionLowError) ms.error(t('apps.exportImport.errorConfigFileLow'))
    else ms.error(error instanceof FormatError ? error.message : t('apps.exportImport.errorConfigFileFormat'))
  }
  finally {
    uploadLoading.value = false
  }
}

async function transfer(direction: 'import' | 'export') {
  if (loading.value || !checkedItems.value.includes('icons')) return
  loading.value = true
  const scope = auth.captureSession()
  const current = () => auth.isSessionCurrent(scope)
  try {
    if (direction === 'export') {
      const groups = await exportIcons(current)
      if (!current()) throw new Error('登录已切换，导出中止')
      exportJson(version.value).addIconsData(groups).exportFile()
      exportRoundModalShow.value = false
    }
    else {
      if (!importObj.value) throw new Error('请重新选择要导入的文件')
      await importIcons(importObj.value.geticons(), current)
      importRoundModalShow.value = false
      ms.success(`${t('common.success')}, ${t('common.refreshPage')}`)
    }
  }
  catch (error) {
    console.warn('[dashboard.transfer] failed', { direction, reason: error instanceof Error ? error.name : 'unknown' })
    ms.error(error instanceof Error ? error.message : t('common.failed'))
  }
  finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="pn-app-page pt-2">
    <BrowserBookmarks :disabled="loading || uploadLoading || importRoundModalShow || exportRoundModalShow" @busy="browserBusy = $event" />
    <NAlert type="info" :bordered="false">
      <p>{{ $t('apps.exportImport.tip') }}</p>
    </NAlert>
    <div class="pn-app-panel pn-app-actions import-export-actions">
      <div>
        <NUpload
          accept=".sun-panel.json,.sunpanel.json"
          :disabled="browserBusy"
          directory-dnd
          :default-upload="false"
          :show-file-list="false"
          @change="handleFileChange"
        >
          <NButton type="primary" size="large" :disabled="browserBusy" :loading="uploadLoading">
            <template #icon>
              <SvgIcon icon="fa6:solid-file-import" />
            </template>
            {{ $t('apps.exportImport.import') }}
          </NButton>
        </NUpload>
      </div>
      <div>
        <NButton secondary size="large" :disabled="browserBusy" @click="exportRoundModalShow = !exportRoundModalShow">
          <template #icon>
            <SvgIcon icon="fa6:solid-file-export" />
          </template>
          {{ $t('apps.exportImport.export') }}
        </NButton>
      </div>
    </div>

    <div class="flex justify-center">
      <a class="pn-app-link" href="https://hslr-s.github.io/sun-panel-tool-page/#/" target="_blank">{{ $t('apps.exportImport.transmuteStandard') }}</a>
    </div>

    <RoundCardModal v-model:show="importRoundModalShow" style="max-width: 400px;" :title=" $t('apps.exportImport.import')">
      <div v-if="importWarning.length > 0">
        <NAlert :title="$t('common.warning')" type="warning">
          <div v-for="(text, index) in importWarning " :key="index">
            {{ text }}
          </div>
        </NAlert>
      </div>
      <NDivider title-placement="left">
        {{ $t('apps.exportImport.selectImportData') }}
      </NDivider>

      <NSpace justify="center" style="margin-top: 20px;">
        <NCheckboxGroup v-model:value="checkedItems">
          <NCheckbox value="icons" :label="$t('apps.exportImport.moduleIcon')" />
        </NCheckboxGroup>
      </NSpace>
      <NSpace justify="center">
        <div class="mt-[50px]">
          <NButton type="success" :disabled="checkedItems.length === 0" :loading="loading" @click="transfer('import')">
            {{ $t('common.continue') }}
          </NButton>
        </div>
      </NSpace>
    </RoundCardModal>

    <RoundCardModal v-model:show="exportRoundModalShow" style="max-width: 400px;" :title=" $t('apps.exportImport.export')">
      <NDivider title-placement="left">
        {{ $t('apps.exportImport.selectExportData') }}
      </NDivider>

      <NSpace justify="center" style="margin-top: 20px;">
        <NCheckboxGroup v-model:value="checkedItems">
          <NCheckbox value="icons" :label="$t('apps.exportImport.moduleIcon')" />
        </NCheckboxGroup>
      </NSpace>
      <NSpace justify="center">
        <div class="mt-[50px]">
          <NButton type="success" :disabled="checkedItems.length === 0" :loading="loading" @click="transfer('export')">
            {{ $t('common.continue') }}
          </NButton>
        </div>
      </NSpace>
    </RoundCardModal>
  </div>
</template>

<style scoped>
.import-export-actions {
  justify-content: center;
  margin: 18px 0;
  padding: clamp(20px, 5vw, 32px);
}

@media (max-width: 560px) {
  .import-export-actions > div,
  .import-export-actions :deep(.n-button) { width: 100%; }
}
</style>
