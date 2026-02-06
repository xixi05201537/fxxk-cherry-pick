<template>
  <div class="app-container">
    <el-card class="main-card" shadow="hover">
      <template #header>
        <div class="card-header">
          <div class="header-left">
            <el-icon class="logo-icon" :size="24"><Monitor /></el-icon>
            <span class="title">Git Cherry-pick Tool</span>
          </div>
          <el-button type="primary" @click="openBrowseDialog" plain>
            <el-icon class="el-icon--left"><FolderOpened /></el-icon>
            打开项目
          </el-button>
        </div>
      </template>

      <!-- 项目信息 -->
      <transition name="el-fade-in">
        <div class="project-section" v-if="repoPath">
          <div class="info-card" :class="{ 'is-valid': repoValid, 'is-invalid': !repoValid }">
            <div class="info-icon">
              <el-icon><FolderOpened /></el-icon>
            </div>
            <div class="info-content">
              <span class="label">当前项目</span>
              <div class="path-row">
                <span class="path" :title="repoPath">{{ repoPath }}</span>
                <el-tag :type="repoValid ? 'success' : 'danger'" size="small" effect="dark" round>
                  {{ repoValid ? '已连接' : '无效' }}
                </el-tag>
              </div>
            </div>
          </div>
        </div>
      </transition>

      <!-- 欢迎提示 -->
      <el-empty v-if="!repoPath" description="请先选择一个 Git 项目" :image-size="200">
        <template #image>
          <el-icon :size="100" color="#dcdfe6"><FolderOpened /></el-icon>
        </template>
      </el-empty>

      <!-- 筛选条件 -->
      <transition name="el-zoom-in-top">
        <div class="filter-section" v-if="repoValid">
          <div class="section-title">
            <el-icon><Search /></el-icon>
            <span>筛选条件</span>
          </div>
          
          <div class="filter-grid">
            <div class="filter-group branch-group">
              <div class="filter-item">
                <span class="label">源分支</span>
                <el-select v-model="sourceBranch" placeholder="选择源分支" @change="saveToCache" filterable>
                  <template #prefix><el-icon><Connection /></el-icon></template>
                  <el-option v-for="branch in branches" :key="branch" :label="branch" :value="branch" />
                </el-select>
              </div>

              <el-button class="swap-btn" circle :icon="Switch" @click="swapBranches" title="互换分支" />

              <div class="filter-item">
                <span class="label">目标分支</span>
                <el-select v-model="targetBranch" placeholder="选择目标分支" @change="saveToCache" filterable>
                  <template #prefix><el-icon><Connection /></el-icon></template>
                  <el-option v-for="branch in branches" :key="branch" :label="branch" :value="branch" />
                </el-select>
              </div>
            </div>

            <div class="filter-group time-group">
              <div class="filter-item">
                <span class="label">时间范围</span>
                <div class="date-range">
                  <el-date-picker
                    v-model="sinceDate"
                    type="datetime"
                    placeholder="开始时间"
                    format="YYYY-MM-DD HH:mm"
                    value-format="YYYY-MM-DDTHH:mm:ss"
                    @change="saveToCache"
                    :prefix-icon="Calendar"
                  />
                  <span class="date-separator">至</span>
                  <el-date-picker
                    v-model="untilDate"
                    type="datetime"
                    placeholder="截止时间 (可选)"
                    format="YYYY-MM-DD HH:mm"
                    value-format="YYYY-MM-DDTHH:mm:ss"
                    @change="saveToCache"
                    :prefix-icon="Calendar"
                  />
                </div>
              </div>
            </div>

            <div class="filter-group author-group">
              <div class="filter-item">
                <span class="label">提交人</span>
                <div class="author-wrapper">
                  <div class="input-row">
                    <el-input
                      v-model="authorInput"
                      placeholder="输入后按 Enter"
                      @keyup.enter="addAuthor"
                      class="author-input"
                    >
                      <template #prefix><el-icon><User /></el-icon></template>
                    </el-input>
                    <div class="tags-container">
                      <el-tag
                        v-for="(author, index) in authors"
                        :key="index"
                        closable
                        @close="removeAuthor(index)"
                        size="small"
                        effect="plain"
                      >
                        {{ author }}
                      </el-tag>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            
            <div class="action-row">
              <el-button type="primary" @click="compareCommits" :loading="comparing" size="large" class="search-btn">
                <el-icon class="el-icon--left"><Search /></el-icon>
                查询提交
              </el-button>
            </div>
          </div>
        </div>
      </transition>

      <!-- 提交列表 -->
      <transition name="el-zoom-in-bottom">
        <div class="results-section" v-if="compared">
          <div class="commits-header">
            <div class="header-title">
              <el-icon><List /></el-icon>
              <span>缺失的提交</span>
              <el-tag type="info" round size="small" class="count-tag">{{ missingCommits.length }}</el-tag>
            </div>
            <div class="commits-actions">
              <el-checkbox v-model="selectAll" @change="toggleSelectAll" border size="small">全选</el-checkbox>
              <el-button
                type="warning"
                size="small"
                :disabled="selectedCommits.length === 0"
                @click="batchCherryPick"
                :loading="batchPicking"
              >
                批量 Pick（{{ selectedCommits.length }}）
              </el-button>
            </div>
          </div>

          <el-table
            :data="missingCommits"
            @selection-change="handleSelectionChange"
            stripe
            highlight-current-row
            class="commits-table"
          >
            <el-table-column type="selection" width="45" />
            <el-table-column prop="shortHash" label="Hash" width="120">
              <template #default="{ row }">
                <span class="hash-badge">{{ row.shortHash }}</span>
              </template>
            </el-table-column>
            <el-table-column label="时间" width="160">
              <template #default="{ row }">
                <span class="time-text">{{ formatDate(row.date) }}</span>
              </template>
            </el-table-column>
            <el-table-column prop="author" label="作者" width="120">
              <template #default="{ row }">
                <div class="author-cell">
                  <el-icon><User /></el-icon>
                  <span>{{ row.author }}</span>
                </div>
              </template>
            </el-table-column>
            <el-table-column prop="message" label="提交信息" show-overflow-tooltip>
               <template #default="{ row }">
                 <span class="commit-msg">{{ row.message }}</span>
               </template>
            </el-table-column>
            <el-table-column label="操作" width="90" fixed="right" align="center">
              <template #default="{ row }">
                <el-button
                  type="primary"
                  size="small"
                  @click="singleCherryPick(row)"
                  :loading="row.picking"
                  link
                >
                  Pick
                </el-button>
              </template>
            </el-table-column>
          </el-table>

          <el-empty v-if="missingCommits.length === 0" description="目标分支已包含所有提交" :image-size="100" />
        </div>
      </transition>
    </el-card>

    <!-- 目录选择对话框 -->
    <el-dialog v-model="browseDialogVisible" title="选择 Git 项目" width="600px" class="browse-dialog">
      <div class="browse-nav">
        <el-button
          :disabled="currentBrowsePath === '/repos' || currentBrowsePath === '/'"
          @click="goToParent"
          plain
          size="small"
        >
          <el-icon><FolderOpened /></el-icon> 上级
        </el-button>
        <div class="path-display">{{ currentBrowsePath }}</div>
      </div>

      <div class="browse-list" v-loading="browseLoading">
        <div
          v-for="dir in directories"
          :key="dir.path"
          class="browse-item"
          :class="{ 'is-repo': dir.isGitRepo }"
          @dblclick="dir.isGitRepo ? selectRepo(dir) : browseTo(dir.path)"
        >
          <div class="item-main">
             <el-icon class="item-icon" :size="20" :color="dir.isGitRepo ? '#67C23A' : '#909399'">
               <component :is="dir.isGitRepo ? 'Connection' : 'FolderOpened'" />
             </el-icon>
             <span class="item-name">{{ dir.name }}</span>
             <el-tag v-if="dir.isGitRepo" size="small" type="success" effect="plain">Git Repo</el-tag>
          </div>
          <div class="item-action">
             <el-button
               v-if="dir.isGitRepo"
               type="primary"
               size="small"
               @click.stop="selectRepo(dir)"
             >
               选择
             </el-button>
             <el-button
               v-else
               size="small"
               @click.stop="browseTo(dir.path)"
               text
             >
               进入
             </el-button>
          </div>
        </div>
        <el-empty v-if="!browseLoading && directories.length === 0" description="空目录" :image-size="60" />
      </div>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  Switch,
  FolderOpened,
  Connection,
  User,
  Calendar,
  Search,
  List,
  Check,
  Close,
  Refresh,
  Monitor
} from '@element-plus/icons-vue'
import * as gitApi from './api/git'

const CACHE_KEY = 'git-cherry-pick-cache'

const repoPath = ref('')
const repoValid = ref(null)
const branches = ref([])
const sourceBranch = ref('')
const targetBranch = ref('')
const authorInput = ref('')
const authors = ref([])
const sinceDate = ref(getTodayStart())
const untilDate = ref(null)
const comparing = ref(false)
const compared = ref(false)
const missingCommits = ref([])
const selectedCommits = ref([])
const selectAll = ref(false)
const batchPicking = ref(false)

const browseDialogVisible = ref(false)
const browseLoading = ref(false)
const currentBrowsePath = ref('/repos')
const parentBrowsePath = ref('')
const directories = ref([])

function getTodayStart() {
  const now = new Date()
  now.setHours(0, 0, 0, 0)
  return now.toISOString().slice(0, 19)
}

const formatDate = (dateStr) => {
  const date = new Date(dateStr)
  return date.toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  })
}

const saveToCache = () => {
  const cache = {
    repoPath: repoPath.value,
    sourceBranch: sourceBranch.value,
    targetBranch: targetBranch.value,
    authors: authors.value,
    sinceDate: sinceDate.value,
    untilDate: untilDate.value
  }
  localStorage.setItem(CACHE_KEY, JSON.stringify(cache))
}

const loadFromCache = () => {
  try {
    const cached = localStorage.getItem(CACHE_KEY)
    if (cached) {
      const cache = JSON.parse(cached)
      if (cache.repoPath) repoPath.value = cache.repoPath
      if (cache.sourceBranch) sourceBranch.value = cache.sourceBranch
      if (cache.targetBranch) targetBranch.value = cache.targetBranch
      if (cache.authors) authors.value = cache.authors
      if (cache.sinceDate) sinceDate.value = cache.sinceDate
      if (cache.untilDate) untilDate.value = cache.untilDate
      return cache.repoPath
    }
  } catch {}
  return null
}

const swapBranches = () => {
  const temp = sourceBranch.value
  sourceBranch.value = targetBranch.value
  targetBranch.value = temp
  saveToCache()
  compareCommits()
}

const addAuthor = () => {
  const value = authorInput.value.trim()
  if (value && !authors.value.includes(value)) {
    authors.value.push(value)
    saveToCache()
  }
  authorInput.value = ''
}

const removeAuthor = (index) => {
  authors.value.splice(index, 1)
  saveToCache()
}

const openBrowseDialog = async () => {
  browseDialogVisible.value = true
  await browseTo('/repos')
}

const browseTo = async (path) => {
  browseLoading.value = true
  try {
    const { data } = await gitApi.browseDirectory(path)
    currentBrowsePath.value = data.currentPath
    parentBrowsePath.value = data.parentPath
    directories.value = data.directories
  } catch (error) {
    ElMessage.error(error.response?.data?.error || '无法读取目录')
  } finally {
    browseLoading.value = false
  }
}

const goToParent = () => {
  if (parentBrowsePath.value && parentBrowsePath.value !== currentBrowsePath.value) {
    browseTo(parentBrowsePath.value)
  }
}

const selectRepo = async (dir) => {
  repoPath.value = dir.path
  browseDialogVisible.value = false
  repoValid.value = null
  branches.value = []
  compared.value = false
  missingCommits.value = []

  try {
    const { data } = await gitApi.validateRepo(dir.path)
    repoValid.value = data.valid

    if (data.valid) {
      const branchRes = await gitApi.getBranches(dir.path)
      branches.value = branchRes.data.branches
      saveToCache()
      ElMessage.success('项目已打开')
    } else {
      ElMessage.error(data.error || '无效的 Git 仓库')
    }
  } catch (error) {
    repoValid.value = false
    ElMessage.error(error.response?.data?.error || '打开项目失败')
  }
}

const initFromCache = async () => {
  const cachedPath = loadFromCache()
  if (cachedPath) {
    try {
      const { data } = await gitApi.validateRepo(cachedPath)
      repoValid.value = data.valid

      if (data.valid) {
        const branchRes = await gitApi.getBranches(cachedPath)
        branches.value = branchRes.data.branches
      }
    } catch {}
  }
}

const compareCommits = async () => {
  if (!sourceBranch.value || !targetBranch.value) {
    ElMessage.warning('请选择源分支和目标分支')
    return
  }

  if (sourceBranch.value === targetBranch.value) {
    ElMessage.warning('源分支和目标分支不能相同')
    return
  }

  if (!sinceDate.value) {
    ElMessage.warning('请选择开始时间')
    return
  }

  comparing.value = true
  compared.value = false
  missingCommits.value = []

  try {
    const { data } = await gitApi.compareCommits(
      repoPath.value,
      sourceBranch.value,
      targetBranch.value,
      {
        authors: authors.value.length > 0 ? authors.value : undefined,
        since: sinceDate.value,
        until: untilDate.value || undefined
      }
    )

    missingCommits.value = data.missingInTarget.map(c => ({ ...c, picking: false }))
    compared.value = true

    if (missingCommits.value.length > 0) {
      ElMessage.success(`找到 ${missingCommits.value.length} 条缺失的提交`)
    } else {
      ElMessage.info('目标分支已包含所有提交')
    }
  } catch (error) {
    ElMessage.error(error.response?.data?.error || '查询失败')
  } finally {
    comparing.value = false
  }
}

const handleSelectionChange = (selection) => {
  selectedCommits.value = selection
  selectAll.value = selection.length === missingCommits.value.length && missingCommits.value.length > 0
}

const toggleSelectAll = (val) => {
  if (val) {
    selectedCommits.value = [...missingCommits.value]
  } else {
    selectedCommits.value = []
  }
}

const singleCherryPick = async (commit) => {
  try {
    await ElMessageBox.confirm(
      `确认将提交 ${commit.shortHash} 应用到 ${targetBranch.value} 分支？`,
      '确认 Cherry-pick',
      { confirmButtonText: '确认', cancelButtonText: '取消', type: 'warning' }
    )

    commit.picking = true

    const { data } = await gitApi.cherryPick(repoPath.value, targetBranch.value, commit.hash)

    if (data.success) {
      ElMessage.success('Cherry-pick 成功')
      missingCommits.value = missingCommits.value.filter(c => c.hash !== commit.hash)
    } else if (data.conflict) {
      ElMessage.error(data.error || '存在冲突，操作已中止')
    } else {
      ElMessage.error(data.error || 'Cherry-pick 失败')
    }
  } catch (error) {
    if (error !== 'cancel') {
      ElMessage.error(error.response?.data?.error || '操作失败')
    }
  } finally {
    commit.picking = false
  }
}

const batchCherryPick = async () => {
  if (selectedCommits.value.length === 0) return

  try {
    await ElMessageBox.confirm(
      `确认将 ${selectedCommits.value.length} 条提交应用到 ${targetBranch.value} 分支？`,
      '确认批量 Cherry-pick',
      { confirmButtonText: '确认', cancelButtonText: '取消', type: 'warning' }
    )

    batchPicking.value = true
    const hashes = selectedCommits.value.map(c => c.hash)

    const { data } = await gitApi.cherryPickBatch(repoPath.value, targetBranch.value, hashes)

    let successCount = 0
    let failedCount = 0

    for (const result of data.results) {
      if (result.success) {
        successCount++
        missingCommits.value = missingCommits.value.filter(c => c.hash !== result.hash)
      } else {
        failedCount++
        if (result.conflict) {
          ElMessage.error(`提交 ${result.hash.substring(0, 7)} 存在冲突，已中止后续操作`)
          break
        }
      }
    }

    if (successCount > 0) {
      ElMessage.success(`成功应用 ${successCount} 条提交`)
    }
    if (failedCount > 0 && !data.results.some(r => r.conflict)) {
      ElMessage.warning(`${failedCount} 条提交失败`)
    }

    selectedCommits.value = []
    selectAll.value = false
  } catch (error) {
    if (error !== 'cancel') {
      ElMessage.error(error.response?.data?.error || '批量操作失败')
    }
  } finally {
    batchPicking.value = false
  }
}

onMounted(() => {
  initFromCache()
})
</script>

<style scoped>
.app-container {
  min-height: 100vh;
  background: #f0f2f5;
  padding: 40px 20px;
  display: flex;
  justify-content: center;
  align-items: flex-start;
}

.main-card {
  width: 100%;
  max-width: 1200px;
  border-radius: 12px;
  overflow: hidden;
  transition: all 0.3s;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.logo-icon {
  color: #409eff;
}

.title {
  font-size: 20px;
  font-weight: 600;
  color: #1f2f3d;
}

/* Project Info Section */
.project-section {
  margin-bottom: 24px;
}

.info-card {
  display: flex;
  align-items: center;
  padding: 16px 20px;
  background: #f8f9fa;
  border: 1px solid #ebeef5;
  border-radius: 8px;
  gap: 16px;
  transition: all 0.3s;
}

.info-card.is-valid {
  border-color: #e1f3d8;
  background: #f0f9eb;
}

.info-card.is-invalid {
  border-color: #fde2e2;
  background: #fef0f0;
}

.info-icon {
  font-size: 24px;
  color: #909399;
}

.is-valid .info-icon {
  color: #67c23a;
}

.is-invalid .info-icon {
  color: #f56c6c;
}

.info-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.info-content .label {
  font-size: 12px;
  color: #909399;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.path-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.path-row .path {
  font-family: 'JetBrains Mono', Consolas, monospace;
  font-size: 15px;
  font-weight: 500;
  color: #303133;
  word-break: break-all;
}

/* Filter Section */
.filter-section {
  background: #fff;
  margin-bottom: 24px;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 16px;
  font-size: 16px;
  font-weight: 600;
  color: #303133;
}

.filter-grid {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.filter-group {
  display: flex;
  align-items: flex-end;
  gap: 16px;
  flex-wrap: wrap;
}

.branch-group {
  align-items: center;
}

.filter-item {
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex: 1;
  min-width: 200px;
}

.filter-item .label {
  font-size: 13px;
  font-weight: 500;
  color: #606266;
}

.swap-btn {
  margin-top: 24px; /* Align with inputs */
  transform: rotate(90deg);
}

.author-wrapper {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.input-row {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
}

.author-input {
  width: 300px;
  flex-shrink: 0;
}

.tags-container {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  min-height: 24px;
  flex: 1;
}

.date-range {
  display: flex;
  align-items: center;
  gap: 10px;
}

.date-separator {
  color: #909399;
  font-size: 13px;
}

.action-row {
  display: flex;
  justify-content: flex-end;
  margin-top: 8px;
}

.search-btn {
  padding-left: 32px;
  padding-right: 32px;
  font-weight: 600;
}

/* Results Section */
.results-section {
  margin-top: 24px;
  border-top: 1px solid #ebeef5;
  padding-top: 24px;
}

.commits-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.header-title {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 16px;
  font-weight: 600;
  color: #303133;
}

.count-tag {
  font-weight: normal;
}

.commits-actions {
  display: flex;
  align-items: center;
  gap: 16px;
}

.commits-table {
  width: 100%;
}

.hash-badge {
  font-family: 'JetBrains Mono', Consolas, monospace;
  background: #ecf5ff;
  color: #409eff;
  padding: 2px 6px;
  border-radius: 4px;
  font-size: 12px;
  border: 1px solid #d9ecff;
}

.time-text {
  color: #606266;
  font-size: 13px;
}

.author-cell {
  display: flex;
  align-items: center;
  gap: 8px;
}

.author-cell .el-avatar {
  flex-shrink: 0;
}

.commit-msg {
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  display: block;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Browse Dialog */
.browse-nav {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
  padding: 8px 12px;
  background: #f5f7fa;
  border-radius: 6px;
}

.path-display {
  flex: 1;
  font-family: 'JetBrains Mono', Consolas, monospace;
  font-size: 13px;
  color: #606266;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.browse-list {
  height: 400px;
  overflow-y: auto;
  border: 1px solid #ebeef5;
  border-radius: 6px;
}

.browse-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-bottom: 1px solid #ebeef5;
  cursor: pointer;
  transition: background 0.2s;
}

.browse-item:last-child {
  border-bottom: none;
}

.browse-item:hover {
  background: #f5f7fa;
}

.browse-item.is-repo {
  background: #f0f9eb;
}

.browse-item.is-repo:hover {
  background: #e1f3d8;
}

.item-main {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: 1;
  overflow: hidden;
}

.item-name {
  font-size: 14px;
  color: #303133;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.item-action {
  margin-left: 12px;
}

/* Responsive adjustments */
@media (max-width: 768px) {
  .app-container {
    padding: 12px;
  }
  
  .filter-group {
    flex-direction: column;
    align-items: stretch;
  }
  
  .swap-btn {
    transform: rotate(90deg);
    align-self: center;
    margin: 8px 0;
  }
  
  .date-range {
    flex-direction: column;
    align-items: stretch;
  }
  
  .date-separator {
    text-align: center;
    transform: rotate(90deg);
  }
}
</style>
