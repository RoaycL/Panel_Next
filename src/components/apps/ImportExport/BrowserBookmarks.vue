<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { NAlert, NButton, useMessage } from 'naive-ui'
import { getBootstrap } from '@/api/sync'
import { mutationPost } from '@/api/panel/mutation'
import { VisitMode } from '@/enums/auth'
import { getRuntime } from '@/runtime'
import { useAuthStore } from '@/store/modules/auth'
import { exportBrowserBookmarks, importBrowserBookmarks, parseBrowserBookmarks, planBrowserBookmarks } from '@/utils/browserBookmarks'

const props = defineProps<{ disabled: boolean }>()
const emit = defineEmits<{ busy: [value: boolean] }>()
const auth = useAuthStore()
const message = useMessage()
const picker = ref<HTMLInputElement>()
const preview = shallowRef<ReturnType<typeof planBrowserBookmarks>>()
const filename = ref('')
const action = ref<'preview' | 'import' | 'export' | ''>('')
const problem = ref('')
const written = ref(0)
const stopping = ref(false)
const account = computed(() => auth.token && auth.visitMode === VisitMode.VISIT_MODE_LOGIN ? auth.userInfo?.id : undefined)
const busy = computed(() => Boolean(action.value) || props.disabled)
let generation = 0
let source = ''

function reset() {
  generation++
  preview.value = undefined
  filename.value = ''
  problem.value = ''
  written.value = 0
  action.value = ''
  stopping.value = false
  emit('busy', false)
}
watch(account, reset, { flush: 'sync' })
onBeforeUnmount(reset)

function scope() {
  return JSON.stringify([account.value, getRuntime().getServerOrigin()])
}

async function run(operation: 'preview' | 'export' | 'import', file?: File) {
  if (busy.value || !account.value) return
  if (operation === 'preview') {
    reset()
    source = scope()
  }
  const origin = operation === 'import' ? source : scope()
  const current = ++generation
  const check = () => {
    if (generation !== current || !account.value || scope() !== origin)
      throw new Error('账号或服务器已切换，请重新选择文件。')
    if (stopping.value)
      throw new Error('已停止，请重试以核对已写入的书签。')
  }
  const read = async () => {
    check()
    const result = await getBootstrap()
    check()
    if (result.code !== 0 || result.data?.account.id !== account.value)
      throw new Error('无法核对当前账号的云端书签，请检查连接和登录状态。')
    return { groups: result.data.panel.groups, revision: result.data.revision }
  }
  action.value = operation
  emit('busy', true)
  problem.value = ''
  stopping.value = false
  written.value = 0
  try {
    if (operation === 'preview' && file) {
      const parsed = parseBrowserBookmarks(await file.text())
      const snapshot = await read()
      check()
      filename.value = file.name
      preview.value = planBrowserBookmarks(parsed, snapshot.groups)
    }
    else if (operation === 'export') {
      const snapshot = await read()
      check()
      const { count, html, skipped } = exportBrowserBookmarks(snapshot.groups)
      if (!count) throw new Error('当前账号没有可导出的网页书签。')
      const anchor = document.createElement('a')
      anchor.href = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }))
      anchor.download = 'Panel-Next-Bookmarks.html'
      anchor.click()
      window.setTimeout(() => URL.revokeObjectURL(anchor.href), 10000)
      message.success(`已生成 ${count} 条书签${skipped ? `，忽略 ${skipped} 条无效链接` : ''}`)
    }
    else if (operation === 'import' && preview.value?.pending.length) {
      const result = await importBrowserBookmarks(preview.value.pending, {
        read,
        async group(title, sort, checkedRevision) {
          check()
          const reply = await mutationPost<Panel.ItemIconGroup>('/panel/itemIconGroup/edit', { title, sort }, { checkedRevision, queueOnFailure: false })
          check()
          if (reply.code !== 0 || reply.queued || !reply.data?.id)
            throw new Error(reply.code === 0 ? '未收到新分组的编号。' : reply.msg || '分组创建失败')
          return reply.data.id
        },
        async add(items, checkedRevision) {
          check()
          const reply = await mutationPost<Panel.ItemInfo[]>('/panel/itemIcon/addMultiple', items, { checkedRevision, queueOnFailure: false })
          check()
          if (reply.code !== 0 || reply.queued || !Array.isArray(reply.data) || reply.data.length !== items.length)
            throw new Error(reply.code === 0 ? '未收到完整的写入结果。' : reply.msg || '书签写入失败')
        },
      }, count => { written.value = count })
      check()
      preview.value = undefined
      message.success(`核对完成，本次新增 ${result.written} 条，已存在 ${result.duplicates} 条。`)
    }
  }
  catch (error) {
    if (current !== generation) return
    if (origin !== scope()) reset()
    const detail = error instanceof Error ? error.message : '请检查网络连接。'
    problem.value = operation === 'import' ? `导入未完成，本次已确认写入 ${written.value} 条。${detail}` : detail
  }
  finally {
    if (current === generation) {
      action.value = ''
      emit('busy', false)
    }
  }
}

function selectFile(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (file) void run('preview', file)
}
</script>

<template>
  <section class="pn-app-panel browser-bookmarks">
    <h3 class="pn-app-heading">
      浏览器书签
    </h3>
    <p v-if="!account" class="pn-app-muted">
      登录后可导入或导出当前账号的浏览器书签。
    </p>
    <template v-else>
      <p class="pn-app-muted">
        支持 Chrome 和 Edge。文件在本机解析，确认后将新增书签同步到当前账号。仅导出分组、标题和网页地址，不含备用内网地址。
      </p>
      <input ref="picker" hidden type="file" accept=".html,.htm,text/html" aria-label="选择浏览器书签文件" @change="selectFile">
      <div class="pn-app-actions">
        <NButton type="primary" :disabled="busy" :loading="action === 'preview'" @click="picker?.click()">
          导入书签 HTML
        </NButton>
        <NButton secondary :disabled="busy || !!preview" :loading="action === 'export'" @click="run('export')">
          导出书签 HTML
        </NButton>
      </div>
      <NAlert v-if="problem" type="warning" :bordered="false" role="alert">
        {{ problem }}
      </NAlert>
      <div v-if="preview" class="bookmark-preview">
        <strong>{{ filename }}</strong>
        <p aria-live="polite">
          新增 {{ preview.pending.length }} 条 · 重复 {{ preview.duplicates }} 条 · 忽略 {{ preview.ignored }} 条
        </p>
        <p class="pn-app-muted">
          跳过账号和文件内的重复链接。仅导入有效的 HTTP / HTTPS 地址，最多 1000 字符。多级文件夹按路径合并为分组，标题和组名最多保留 50 个字符。
        </p>
        <div v-if="preview.pending.length" class="bookmark-folders">
          <div v-for="[folder, items] in preview.folders" :key="folder">
            <span>{{ folder }}</span><b>{{ items.length }}</b>
          </div>
        </div>
        <div class="pn-app-actions">
          <NButton v-if="preview.pending.length" type="primary" :loading="action === 'import'" :disabled="busy" @click="run('import')">
            {{ action === 'import' ? `已写入 ${written} 条` : problem ? '重新核对并重试' : '确认导入' }}
          </NButton>
          <NButton v-if="action === 'import'" secondary :disabled="stopping" @click="stopping = true">
            {{ stopping ? '正在停止' : '停止导入' }}
          </NButton>
          <NButton v-else secondary :disabled="busy" @click="reset">
            取消
          </NButton>
        </div>
      </div>
    </template>
  </section>
</template>

<style scoped>
.browser-bookmarks,
.bookmark-preview {
  display: grid;
  gap: 12px;
  min-width: 0;
  overflow-wrap: anywhere;
}
.browser-bookmarks {
  padding: clamp(16px, 4vw, 24px);
  margin-bottom: 16px;
}
.browser-bookmarks h3,
.browser-bookmarks p { margin: 0; }
.bookmark-preview {
  border-top: 1px solid var(--pn-color-border, #94a3b840);
  padding-top: 12px;
}
.bookmark-folders {
  max-height: 140px;
  overflow: auto;
}
.bookmark-folders > div {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 4px 8px;
}
</style>
