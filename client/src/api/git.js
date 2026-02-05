import axios from 'axios'

const api = axios.create({
  baseURL: '/api/git',
  timeout: 30000
})

export const browseDirectory = (path) => {
  return api.post('/browse', { path })
}

export const validateRepo = (path) => {
  return api.post('/validate-repo', { path })
}

export const getBranches = (path) => {
  return api.post('/branches', { path })
}

export const getCommits = (path, branch, options = {}) => {
  return api.post('/commits', { path, branch, ...options })
}

export const compareCommits = (path, sourceBranch, targetBranch, options = {}) => {
  return api.post('/compare', {
    path,
    sourceBranch,
    targetBranch,
    authors: options.authors,
    since: options.since,
    until: options.until
  })
}

export const cherryPick = (path, targetBranch, commitHash) => {
  return api.post('/cherry-pick', { path, targetBranch, commitHash })
}

export const cherryPickBatch = (path, targetBranch, commitHashes) => {
  return api.post('/cherry-pick-batch', { path, targetBranch, commitHashes })
}
