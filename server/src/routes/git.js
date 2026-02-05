const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const GitService = require('../services/gitService');

// 浏览目录
router.post('/browse', async (req, res) => {
  try {
    const { path: dirPath } = req.body;
    const targetPath = dirPath || '/repos';

    if (!fs.existsSync(targetPath)) {
      return res.status(400).json({ error: '路径不存在' });
    }

    const stat = fs.statSync(targetPath);
    if (!stat.isDirectory()) {
      return res.status(400).json({ error: '不是有效的目录' });
    }

    const items = fs.readdirSync(targetPath, { withFileTypes: true });
    const directories = [];

    for (const item of items) {
      if (item.isDirectory() && !item.name.startsWith('.')) {
        const fullPath = path.join(targetPath, item.name);
        const isGitRepo = fs.existsSync(path.join(fullPath, '.git'));
        directories.push({
          name: item.name,
          path: fullPath,
          isGitRepo
        });
      }
    }

    directories.sort((a, b) => a.name.localeCompare(b.name));

    res.json({
      currentPath: targetPath,
      parentPath: path.dirname(targetPath),
      directories
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/validate-repo', async (req, res) => {
  try {
    const { path } = req.body;
    if (!path) {
      return res.status(400).json({ valid: false, error: '路径不能为空' });
    }
    const result = await GitService.validateRepo(path);
    res.json(result);
  } catch (error) {
    res.status(500).json({ valid: false, error: error.message });
  }
});

router.post('/branches', async (req, res) => {
  try {
    const { path } = req.body;
    if (!path) {
      return res.status(400).json({ error: '路径不能为空' });
    }

    const validation = await GitService.validateRepo(path);
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error });
    }

    const gitService = new GitService(path);
    const result = await gitService.getBranches();
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/commits', async (req, res) => {
  try {
    const { path, branch, author, since, until } = req.body;
    if (!path || !branch) {
      return res.status(400).json({ error: '路径和分支不能为空' });
    }

    const gitService = new GitService(path);
    const commits = await gitService.getCommits(branch, { author, since, until });
    res.json({ commits });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/compare', async (req, res) => {
  try {
    const { path, sourceBranch, targetBranch, authors, since, until } = req.body;
    if (!path || !sourceBranch || !targetBranch) {
      return res.status(400).json({ error: '路径、源分支和目标分支不能为空' });
    }

    const gitService = new GitService(path);
    const result = await gitService.compareCommits(sourceBranch, targetBranch, {
      authors,
      since,
      until
    });
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/cherry-pick', async (req, res) => {
  try {
    const { path, targetBranch, commitHash } = req.body;
    if (!path || !targetBranch || !commitHash) {
      return res.status(400).json({ error: '路径、目标分支和提交哈希不能为空' });
    }

    const gitService = new GitService(path);
    const result = await gitService.cherryPick(targetBranch, commitHash);
    res.json(result);
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

router.post('/cherry-pick-batch', async (req, res) => {
  try {
    const { path, targetBranch, commitHashes } = req.body;
    if (!path || !targetBranch || !commitHashes || !commitHashes.length) {
      return res.status(400).json({ error: '路径、目标分支和提交哈希列表不能为空' });
    }

    const gitService = new GitService(path);
    const result = await gitService.cherryPickBatch(targetBranch, commitHashes);
    res.json(result);
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;
