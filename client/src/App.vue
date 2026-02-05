<template>
  <div class="app-container">
    <el-card class="main-card">
      <template #header>
        <div class="card-header">
          <span>Git Cherry-pick Tool</span>
        </div>
      </template>

      <!-- 项目路径选择 -->
      <el-form :inline="true" class="form-section">
        <el-form-item label="项目路径">
          <el-input
            v-model="repoPath"
            placeholder="点击右侧按钮选择项目"
            style="width: 400px"
            readonly
          />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="openBrowseDialog">
            打开项目
          </el-button>
        </el-form-item>
        <el-tag v-if="repoValid === true" type="success">有效仓库</el-tag>
        <el-tag v-if="repoValid === false" type="danger">无效路径</el-tag>
      </el-form>

      <!-- 目录选择对话框 -->
      <el-dialog v-model="browseDialogVisible" title="选择 Git 项目" width="600px">
        <div class="browse-header">
          <el-button
            :disabled="currentBrowsePath === '/repos' || currentBrowsePath === '/'"
            @click="goToParent"
            size="small"
          >
            返回上级
          </el-button>
          <span class="current-path">{{ currentBrowsePath }}</span>
        </div>
        <div class="directory-list" v-loading="browseLoading">
          <div
            v-for="dir in directories"
            :key="dir.path"
            class="directory-item"
            :class="{ 'is-git-repo': dir.isGitRepo }"
            @dblclick="dir.isGitRepo ? selectRepo(dir) : browseTo(dir.path)"
          >
            <span class="dir-icon">{{ dir.isGitRepo ? '📦' : '📁' }}</span>
            <span class="dir-name">{{ dir.name }}</span>
            <el-tag v-if="dir.isGitRepo" size="small" type="success">Git</el-tag>
            <el-button
              v-if="dir.isGitRepo"
              type="primary"
              size="small"
              @click.stop="selectRepo(dir)"
              style="margin-left: auto"
            >
              选择
            </el-button>
            <el-button
              v-else
              size="small"
              @click.stop="browseTo(dir.path)"
              style="margin-left: auto"
            >
              进入
            </el-button>
          </div>
          <el-empty v-if="!browseLoading && directories.length === 0" description="没有子目录" />
        </div>
      </el-dialog>

      <!-- 筛选条件 -->
      <el-form :inline="true" class="form-section" v-if="repoValid">
        <el-form-item label="源分支">
          <el-select v-model="sourceBranch" placeholder="选择源分支" style="width: 180px" @change="saveToCache">
            <el-option
              v-for="branch in branches"
              :key="branch"
              :label="branch"
              :value="branch"
            />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button
            :icon="Switch"
            circle
            @click="swapBranches"
            title="互换分支"
          />
        </el-form-item>
        <el-form-item label="目标分支">
          <el-select v-model="targetBranch" placeholder="选择目标分支" style="width: 180px" @change="saveToCache">
            <el-option
              v-for="branch in branches"
              :key="branch"
              :label="branch"
              :value="branch"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="提交人">
          <div class="author-input-wrapper">
            <el-input
              v-model="authorInput"
              placeholder="输入后回车"
              style="width: 140px"
              @keyup.enter="addAuthor"
            />
            <div class="author-tags" v-if="authors.length > 0">
              <el-tag
                v-for="(author, index) in authors"
                :key="index"
                closable
                @close="removeAuthor(index)"
                size="small"
              >
                {{ author }}
              </el-tag>
            </div>
          </div>
        </el-form-item>
        <el-form-item label="开始时间">
          <el-date-picker
            v-model="sinceDate"
            type="datetime"
            placeholder="选择时间"
            style="width: 200px"
            format="YYYY-MM-DD HH:mm:ss"
            value-format="YYYY-MM-DDTHH:mm:ss"
            @change="saveToCache"
          />
        </el-form-item>
        <el-form-item label="截止时间">
          <el-date-picker
            v-model="untilDate"
            type="datetime"
            placeholder="可选"
            style="width: 200px"
            format="YYYY-MM-DD HH:mm:ss"
            value-format="YYYY-MM-DDTHH:mm:ss"
            @change="saveToCache"
          />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="compareCommits" :loading="comparing">
            查询
          </el-button>
        </el-form-item>
      </el-form>

      <!-- 提交列表 -->
      <div v-if="missingCommits.length > 0" class="commits-section">
        <div class="commits-header">
          <span>目标分支缺失的提交 ({{ missingCommits.length }} 条)</span>
          <div>
            <el-checkbox v-model="selectAll" @change="toggleSelectAll">全选</el-checkbox>
            <el-button
              type="warning"
              size="small"
              :disabled="selectedCommits.length === 0"
              @click="batchCherryPick"
              :loading="batchPicking"
              style="margin-left: 16px"
            >
              批量 Cherry-pick ({{ selectedCommits.length }})
            </el-button>
          </div>
        </div>

        <el-table :data="missingCommits" style="width: 100%" @selection-change="handleSelectionChange">
          <el-table-column type="selection" width="55" />
          <el-table-column prop="shortHash" label="Hash" width="80" />
          <el-table-column prop="date" label="日期" width="180">
            <template #default="{ row }">
              {{ formatDate(row.date) }}
            </template>
          </el-table-column>
          <el-table-column prop="author" label="作者" width="120" />
          <el-table-column prop="message" label="提交信息" show-overflow-tooltip />
          <el-table-column label="操作" width="100" fixed="right">
            <template #default="{ row }">
              <el-button
                type="primary"
                size="small"
                @click="singleCherryPick(row)"
                :loading="row.picking"
              >
                Pick
              </el-button>
            </template>
          </el-table-column>
        </el-table>
      </div>

      <el-empty v-else-if="compared && missingCommits.length === 0" description="没有缺失的提交" />
    </el-card>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Switch } from '@element-plus/icons-vue'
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

// 目录浏览相关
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
    year: 'numeric',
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
  selectAll.value = selection.length === missingCommits.value.length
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

<style>
body {
  margin: 0;
  padding: 0;
  background-color: #f5f7fa;
}

.app-container {
  padding: 20px;
  min-height: 100vh;
}

.main-card {
  max-width: 1400px;
  margin: 0 auto;
}

.card-header {
  font-size: 20px;
  font-weight: bold;
}

.form-section {
  margin-bottom: 20px;
  padding-bottom: 20px;
  border-bottom: 1px solid #ebeef5;
}

.commits-section {
  margin-top: 20px;
}

.commits-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  font-size: 16px;
  font-weight: 500;
}

.browse-header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
  padding-bottom: 12px;
  border-bottom: 1px solid #ebeef5;
}

.current-path {
  font-family: monospace;
  color: #606266;
  font-size: 14px;
}

.directory-list {
  max-height: 400px;
  overflow-y: auto;
}

.directory-item {
  display: flex;
  align-items: center;
  padding: 10px 12px;
  border-radius: 4px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.directory-item:hover {
  background-color: #f5f7fa;
}

.directory-item.is-git-repo {
  background-color: #f0f9eb;
}

.directory-item.is-git-repo:hover {
  background-color: #e1f3d8;
}

.dir-icon {
  margin-right: 8px;
  font-size: 18px;
}

.dir-name {
  flex: 1;
  font-size: 14px;
  margin-right: 8px;
}

.author-input-wrapper {
  display: flex;
  align-items: center;
  gap: 8px;
}

.author-tags {
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
}
</style>
