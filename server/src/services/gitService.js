const simpleGit = require('simple-git');
const path = require('path');
const fs = require('fs');

class GitService {
  constructor(repoPath) {
    this.repoPath = repoPath;
    this.git = simpleGit(repoPath);
  }

  static async validateRepo(repoPath) {
    try {
      if (!fs.existsSync(repoPath)) {
        return { valid: false, error: '路径不存在' };
      }
      const git = simpleGit(repoPath);
      const isRepo = await git.checkIsRepo();
      if (!isRepo) {
        return { valid: false, error: '不是有效的 Git 仓库' };
      }
      return { valid: true };
    } catch (error) {
      return { valid: false, error: error.message };
    }
  }

  async getBranches() {
    const branchSummary = await this.git.branch(['-a']);
    const branches = [];

    for (const [name, branch] of Object.entries(branchSummary.branches)) {
      if (name.startsWith('remotes/origin/') && !name.includes('HEAD')) {
        branches.push(name.replace('remotes/origin/', ''));
      } else if (!name.startsWith('remotes/')) {
        branches.push(name);
      }
    }

    const uniqueBranches = [...new Set(branches)];
    return {
      branches: uniqueBranches,
      current: branchSummary.current
    };
  }

  async getCommitsByBranch(branch, options = {}) {
    const { authors, since, until } = options;

    const args = ['log', branch, '--format=%H|%h|%s|%an|%ae|%aI'];

    if (since) {
      args.push(`--since=${since}`);
    }
    if (until) {
      args.push(`--until=${until}`);
    }
    if (authors && authors.length > 0) {
      for (const author of authors) {
        args.push(`--author=${author}`);
      }
    }

    args.push('--no-merges');
    args.push('-n', '500');

    try {
      const output = await this.git.raw(args);
      if (!output.trim()) return [];

      return output.trim().split('\n').map(line => {
        const [hash, shortHash, message, author, email, date] = line.split('|');
        return { hash, shortHash, message, author, email, date };
      });
    } catch (error) {
      throw new Error(`获取提交记录失败: ${error.message}`);
    }
  }

  async compareCommits(sourceBranch, targetBranch, options = {}) {
    const { authors, since, until } = options;

    try {
      const [sourceCommits, targetCommits] = await Promise.all([
        this.getCommitsByBranch(`origin/${sourceBranch}`, { authors, since, until }),
        this.getCommitsByBranch(`origin/${targetBranch}`, { authors, since, until })
      ]);

      const targetMessages = new Set(targetCommits.map(c => c.message.trim()));

      const missingInTarget = sourceCommits.filter(
        commit => !targetMessages.has(commit.message.trim())
      );

      return {
        sourceCommits,
        targetCommits,
        missingInTarget
      };
    } catch (error) {
      throw error;
    }
  }

  async stashChanges() {
    const status = await this.git.status();
    const hasChanges = status.modified.length > 0 ||
                       status.staged.length > 0 ||
                       status.not_added.length > 0 ||
                       status.deleted.length > 0;

    if (hasChanges) {
      await this.git.raw(['stash', 'push', '-u', '-m', 'auto-stash-before-cherry-pick']);
      return true;
    }
    return false;
  }

  async popStash(didStash) {
    if (didStash) {
      try {
        await this.git.raw(['stash', 'pop']);
      } catch {}
    }
  }

  async cherryPick(targetBranch, commitHash) {
    const currentBranch = (await this.git.branch()).current;
    let didStash = false;

    try {
      didStash = await this.stashChanges();
      await this.git.checkout(targetBranch);
      await this.git.raw(['cherry-pick', commitHash]);

      await this.git.checkout(currentBranch);
      await this.popStash(didStash);
      return { success: true };
    } catch (error) {
      const errorMsg = error.message || '';

      if (errorMsg.includes('conflict') || errorMsg.includes('CONFLICT')) {
        await this.git.raw(['cherry-pick', '--abort']);
        await this.git.checkout(currentBranch);
        await this.popStash(didStash);
        return {
          success: false,
          conflict: true,
          error: '存在代码冲突，cherry-pick 已中止'
        };
      }

      try {
        await this.git.raw(['cherry-pick', '--abort']);
      } catch {}

      try {
        await this.git.checkout(currentBranch);
        await this.popStash(didStash);
      } catch {}
      return { success: false, error: error.message };
    }
  }

  async cherryPickBatch(targetBranch, commitHashes) {
    const results = [];
    const currentBranch = (await this.git.branch()).current;
    let didStash = false;

    try {
      didStash = await this.stashChanges();
      await this.git.checkout(targetBranch);

      for (const hash of commitHashes) {
        try {
          await this.git.raw(['cherry-pick', hash]);
          results.push({ hash, success: true });
        } catch (error) {
          const errorMsg = error.message || '';

          if (errorMsg.includes('conflict') || errorMsg.includes('CONFLICT')) {
            await this.git.raw(['cherry-pick', '--abort']);
            results.push({
              hash,
              success: false,
              conflict: true,
              error: '存在代码冲突'
            });
            break;
          }

          try {
            await this.git.raw(['cherry-pick', '--abort']);
          } catch {}

          results.push({ hash, success: false, error: error.message });
          break;
        }
      }

      await this.git.checkout(currentBranch);
      await this.popStash(didStash);
    } catch (error) {
      try {
        await this.git.checkout(currentBranch);
        await this.popStash(didStash);
      } catch {}
      throw error;
    }

    return { results };
  }
}

module.exports = GitService;
