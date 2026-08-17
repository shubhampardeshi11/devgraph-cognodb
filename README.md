# DevGraph — Developer Skill & Team Recommendation Engine

A graph-powered web application that maps developer skills, skill prerequisites, and project requirements using **CognoDB** (openCypher over Bolt).

## Use case

DevGraph helps engineering managers answer two relationship-heavy questions:

1. **Who already has the prerequisite skills** needed to learn or work with a target technology?
2. **Which developers best match a project's skill requirements**, including indirect matches through skill dependency chains?

## Why a graph database?

Skill ecosystems are naturally graph-shaped: developers *have* skills, skills *require knowledge of* other skills, and projects *use* skills. These are many-to-many relationships with variable-depth paths.

In a relational schema, answering "find developers who match project X, including anyone with skills that transitively satisfy requirements" requires recursive CTEs or multiple self-joins across bridge tables. In CognoDB, the same question is a direct variable-length traversal:

```
(Project)-[:USES_SKILL]->(Skill)<-[:REQUIRES_KNOWLEDGE_OF*0..2]-(Skill)<-[:HAS_SKILL]-(Developer)
```

Graph databases earn their place here because the **queries follow the shape of the problem** — connections and paths — rather than forcing recursive SQL over normalized rows.

## Data model

```mermaid
graph LR
  Developer -->|HAS_SKILL| Skill
  Skill -->|REQUIRES_KNOWLEDGE_OF| Skill
  Project -->|USES_SKILL| Skill
```

| Node | Properties |
|------|------------|
| `Developer` | `id`, `name`, `title`, `experienceYears` |
| `Skill` | `id`, `name`, `category` |
| `Project` | `id`, `name`, `domain` |

| Relationship | Properties |
|--------------|------------|
| `HAS_SKILL` | `proficiency` (Expert / Advanced / Intermediate) |
| `REQUIRES_KNOWLEDGE_OF` | — |
| `USES_SKILL` | — |

## Main Cypher queries

### 1. Multi-hop skill pathway (2+ hops)

Finds developers who hold prerequisite skills for a target skill, traversing up to 3 dependency hops:

```cypher
MATCH (target:Skill {name: $targetSkill})<-[:REQUIRES_KNOWLEDGE_OF*1..3]-(prereq:Skill)<-[r:HAS_SKILL]-(dev:Developer)
RETURN dev.name, dev.title, prereq.name, r.proficiency
```

**Endpoint:** `GET /api/recommendations/pathway?targetSkill=JavaScript`

### 2. Project team matcher (relational-awkward query)

Matches developers to a project by traversing skill dependency chains and scoring overlap:

```cypher
MATCH (p:Project {id: $projectId})-[:USES_SKILL]->(requiredSkill:Skill)
MATCH (requiredSkill)<-[:REQUIRES_KNOWLEDGE_OF*0..2]-(subSkill:Skill)<-[:HAS_SKILL]-(dev:Developer)
RETURN p.name, dev.name, collect(DISTINCT subSkill.name), count(DISTINCT subSkill)
ORDER BY count(DISTINCT subSkill) DESC
```

**Endpoint:** `GET /api/recommendations/project-team/:projectId`

### 3. Graph overview

```cypher
MATCH (d:Developer)-[r:HAS_SKILL]->(s:Skill)
RETURN d.name, d.title, s.name, r.proficiency
LIMIT 50
```

**Endpoint:** `GET /api/graph/overview`

All API queries use **parameterized** Cypher via the official Neo4j driver — no string concatenation.

## Setup

### 1. Create a CognoDB Cloud instance

1. Sign up at [console.cognodb.com/signup](https://console.cognodb.com/signup) (free tier, no credit card).
2. Create a free **c0** instance and pick a region.
3. Copy the connection URI (`bolt+s://<instance-id>.databases.cognodb.cloud`) and the generated password for user `cognodb`. The password is shown only once.

### 2. Configure environment

```bash
cp .env.example .env
```

Edit `.env` with your CognoDB URI and password.

### 3. Install and seed

```bash
npm install
cd client && npm install && cd ..
npm run seed
```

### 4. Run locally

```bash
npm run dev
```

- API: http://localhost:5000
- UI: http://localhost:3000

## GitHub setup

```bash
git init
git add .
git commit -m "Initial commit: DevGraph CognoDB assignment"
```

Create a new repository on GitHub (e.g. `devgraph-cognodb`), then:

```bash
git remote add origin https://github.com/<your-username>/devgraph-cognodb.git
git branch -M main
git push -u origin main
```

## Deploy to Render (free tier)

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/shubhampardeshi11/devgraph-cognodb)

1. Click **Deploy to Render** above (or go to [render.com](https://render.com) → **New → Blueprint** and select this repo).
2. Set environment variables when prompted:
   - `COGNODB_URI` — your `bolt+s://...` URI
   - `COGNODB_PASSWORD` — your CognoDB password
3. Wait for the build to finish (~3–5 min on first deploy).
4. Database is already seeded if you ran `npm run seed` locally against the same CognoDB instance. Otherwise open the Render **Shell** and run:

```bash
npm run seed
```

5. Copy your Render URL (e.g. `https://devgraph-cognodb.onrender.com`) into the README demo section below.

> **Note:** Free Render services spin down after inactivity. The first request may take ~30 seconds to wake up.

## Project structure

```
devgraph-cognodb/
├── client/           # React frontend
├── scripts/seed.js   # Data loading script
├── src/config/db.js  # CognoDB connection (env vars)
├── server.js         # Express API + Cypher queries
└── .env.example      # Environment template (no secrets)
```

## Screenshots

| Skill Pathways | Team Matcher | Graph Overview |
|----------------|--------------|----------------|
| ![Skill Pathways](docs/screenshots/pathway-view.svg) | ![Team Matcher](docs/screenshots/team-view.svg) | ![Graph Overview](docs/screenshots/graph-view.svg) |

## Demo

- **Live demo:** Local app running with live CognoDB instance on http://localhost:3000
- **Screen recording:** Included in the repository screenshots above; a short video can be captured from the running app if needed

## Tech stack

- **Database:** CognoDB Cloud (openCypher / Bolt 5.x)
- **Driver:** neo4j-driver (official Neo4j JavaScript driver)
- **Backend:** Node.js, Express
- **Frontend:** React
