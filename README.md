# Git Cherry-pick Tool

A visual Git Cherry-pick management tool with Vue 3 frontend and Node.js backend.

## Features

- Browse and select local Git repositories
- Compare commits between two branches
- Filter by time range (with datetime picker)
- Filter by multiple authors (tag-based input)
- Identify missing commits in target branch (by commit message)
- Single or batch cherry-pick operations
- Swap source/target branches with one click
- Auto-stash uncommitted changes before cherry-pick
- Conflict detection and auto-abort
- LocalStorage cache for settings persistence

## Tech Stack

- **Frontend**: Vue 3 + Element Plus + Vite
- **Backend**: Node.js + Express + simple-git
- **Deployment**: Docker + Docker Compose

## Quick Start with Docker

1. Clone the repository:
```bash
git clone https://github.com/xixi05201537/fxxk-cherry-pick.git
cd fxxk-cherry-pick
```

2. Edit `docker-compose.yml` to mount your Git repositories:
```yaml
volumes:
  - /path/to/your/git/repos:/repos:rw
```

3. Build and start:
```bash
docker-compose up -d --build
```

4. Open http://localhost:8080 in your browser

5. Enter the container path (e.g., `/repos/your-project`) to select a Git project

## Local Development

### Backend
```bash
cd server
npm install
npm run dev
```

### Frontend
```bash
cd client
npm install
npm run dev
```

Visit http://localhost:5173

## Project Structure

```
fxxk-cherry-pick/
├── docker-compose.yml
├── server/
│   ├── Dockerfile
│   ├── package.json
│   └── src/
│       ├── index.js
│       ├── routes/git.js
│       └── services/gitService.js
└── client/
    ├── Dockerfile
    ├── nginx.conf
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── main.js
        ├── App.vue
        └── api/git.js
```

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/git/browse | Browse directories |
| POST | /api/git/validate-repo | Validate Git repository |
| POST | /api/git/branches | Get branch list |
| POST | /api/git/compare | Compare commits between branches |
| POST | /api/git/cherry-pick | Cherry-pick single commit |
| POST | /api/git/cherry-pick-batch | Cherry-pick multiple commits |

## Screenshots

### Main Interface
- Select project via directory browser
- Choose source and target branches
- Filter by authors and time range
- View missing commits in target branch
- Pick commits individually or in batch

## License

MIT
