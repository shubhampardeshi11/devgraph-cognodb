const fs = require('fs');
const path = require('path');

const files = {
  '.env': `PORT=5000
COGNODB_URI=bolt+s://<your-instance-id>.databases.cognodb.cloud
COGNODB_USER=cognodb
COGNODB_PASSWORD=<your-generated-password>
`,

  'package.json': `{
  "name": "devgraph-cognodb",
  "version": "1.0.0",
  "description": "Developer Skill & Path Recommendation Engine backed by CognoDB Graph Database",
  "main": "server.js",
  "scripts": {
    "start": "node server.js",
    "server": "nodemon server.js",
    "client": "npm start --prefix client",
    "dev": "concurrently \\"npm run server\\" \\"npm run client\\"",
    "seed": "node scripts/seed.js"
  },
  "dependencies": {
    "cors": "^2.8.5",
    "dotenv": "^16.4.5",
    "express": "^4.19.2",
    "neo4j-driver": "^5.20.0"
  },
  "devDependencies": {
    "concurrently": "^8.2.2",
    "nodemon": "^3.1.0"
  }
}
`,

  'src/config/db.js': `const neo4j = require('neo4j-driver');
require('dotenv').config();

const uri = process.env.COGNODB_URI;
const user = process.env.COGNODB_USER || 'cognodb';
const password = process.env.COGNODB_PASSWORD;

if (!uri || !password) {
  console.error('ERROR: Missing COGNODB_URI or COGNODB_PASSWORD in environment setup.');
  process.exit(1);
}

const driver = neo4j.driver(
  uri,
  neo4j.auth.basic(user, password),
  {
    maxConnectionPoolSize: 25,
    connectionTimeout: 10000,
  }
);

module.exports = driver;
`,

  'scripts/seed.js': `const driver = require('../src/config/db');

const seedDatabase = async () => {
  const session = driver.session();
  try {
    console.log('1. Clearing existing graph nodes and relationships...');
    await session.run('MATCH (n) DETACH DELETE n');

    console.log('2. Creating Skill nodes...');
    const skills = [
      { id: 's1', name: 'JavaScript', category: 'Language' },
      { id: 's2', name: 'TypeScript', category: 'Language' },
      { id: 's3', name: 'React', category: 'Frontend' },
      { id: 's4', name: 'Node.js', category: 'Backend' },
      { id: 's5', name: 'Cypher', category: 'Database' },
      { id: 's6', name: 'Graph Databases', category: 'Database Architecture' },
      { id: 's7', name: 'GraphQL', category: 'API' }
    ];

    for (const skill of skills) {
      await session.run(
        \`CREATE (s:Skill {id: $id, name: $name, category: $category})\`,
        skill
      );
    }

    console.log('3. Creating Developer nodes...');
    const developers = [
      { id: 'd1', name: 'Aarav Sharma', title: 'Full-Stack Developer', experienceYears: 4 },
      { id: 'd2', name: 'Neha Gupta', title: 'Backend Engineer', experienceYears: 5 },
      { id: 'd3', name: 'Rohan Mehta', title: 'Frontend Specialist', experienceYears: 3 },
      { id: 'd4', name: 'Priya Nair', title: 'Data Engineer', experienceYears: 6 }
    ];

    for (const dev of developers) {
      await session.run(
        \`CREATE (d:Developer {id: $id, name: $name, title: $title, experienceYears: $experienceYears})\`,
        dev
      );
    }

    console.log('4. Creating Project nodes...');
    const projects = [
      { id: 'p1', name: 'Analytics Dashboard', domain: 'FinTech' },
      { id: 'p2', name: 'Knowledge Graph Platform', domain: 'AI & Data' }
    ];

    for (const project of projects) {
      await session.run(
        \`CREATE (p:Project {id: $id, name: $name, domain: $domain})\`,
        project
      );
    }

    console.log('5. Creating Multi-Hop Skill Prerequisite relationships...');
    const skillDependencies = [
      { parent: 's3', child: 's1' },
      { parent: 's2', child: 's1' },
      { parent: 's5', child: 's6' },
      { parent: 's7', child: 's4' }
    ];

    for (const dep of skillDependencies) {
      await session.run(
        \`MATCH (a:Skill {id: $parent}), (b:Skill {id: $child})
         CREATE (a)-[:REQUIRES_KNOWLEDGE_OF]->(b)\`,
        dep
      );
    }

    console.log('6. Creating HAS_SKILL relationships...');
    const devSkills = [
      { devId: 'd1', skillId: 's1', proficiency: 'Expert' },
      { devId: 'd1', skillId: 's3', proficiency: 'Advanced' },
      { devId: 'd1', skillId: 's4', proficiency: 'Intermediate' },
      { devId: 'd2', skillId: 's4', proficiency: 'Expert' },
      { devId: 'd2', skillId: 's5', proficiency: 'Advanced' },
      { devId: 'd2', skillId: 's6', proficiency: 'Advanced' },
      { devId: 'd3', skillId: 's1', proficiency: 'Expert' },
      { devId: 'd3', skillId: 's3', proficiency: 'Expert' },
      { devId: 'd4', skillId: 's5', proficiency: 'Expert' },
      { devId: 'd4', skillId: 's6', proficiency: 'Expert' }
    ];

    for (const ds of devSkills) {
      await session.run(
        \`MATCH (d:Developer {id: $devId}), (s:Skill {id: $skillId})
         CREATE (d)-[:HAS_SKILL {proficiency: $proficiency}]->(s)\`,
        ds
      );
    }

    console.log('7. Creating USES_SKILL relationships for Projects...');
    const projectSkills = [
      { projectId: 'p1', skillId: 's3' },
      { projectId: 'p1', skillId: 's4' },
      { projectId: 'p2', skillId: 's5' },
      { projectId: 'p2', skillId: 's6' }
    ];

    for (const ps of projectSkills) {
      await session.run(
        \`MATCH (p:Project {id: $projectId}), (s:Skill {id: $skillId})
         CREATE (p)-[:USES_SKILL]->(s)\`,
        ps
      );
    }

    console.log('SUCCESS: Database successfully seeded with nodes and relationships.');
  } catch (error) {
    console.error('ERROR seeding database:', error);
  } finally {
    await session.close();
    process.exit(0);
  }
};

seedDatabase();
`,

  'server.js': `const express = require('express');
const cors = require('cors');
const driver = require('./src/config/db');

const app = express();
app.use(cors());
app.use(express.json());

app.use(async (req, res, next) => {
  const session = driver.session();
  try {
    await session.run('RETURN 1');
    session.close();
    next();
  } catch (err) {
    session.close();
    return res.status(503).json({
      error: 'Database Service Unavailable',
      details: 'Unable to communicate with CognoDB Cloud. Check cluster connectivity.'
    });
  }
});

app.get('/api/graph/overview', async (req, res) => {
  const session = driver.session();
  try {
    const result = await session.run(\`
      MATCH (d:Developer)-[r:HAS_SKILL]->(s:Skill)
      RETURN d.name AS developer, d.title AS title, s.name AS skill, r.proficiency AS proficiency
      LIMIT 50
    \`);
    const data = result.records.map(record => ({
      developer: record.get('developer'),
      title: record.get('title'),
      skill: record.get('skill'),
      proficiency: record.get('proficiency')
    }));
    res.json({ success: true, data });
  } catch (error) {
    res.status(500).json({ error: error.message });
  } finally {
    await session.close();
  }
});

app.get('/api/recommendations/pathway', async (req, res) => {
  const { targetSkill } = req.query;
  const session = driver.session();
  
  const query = \`
    MATCH (target:Skill {name: $targetSkill})<-[:REQUIRES_KNOWLEDGE_OF*1..3]-(prereq:Skill)<-[r:HAS_SKILL]-(dev:Developer)
    RETURN dev.name AS developer, dev.title AS title, prereq.name AS prerequisiteSkill, r.proficiency AS proficiency
  \`;

  try {
    const result = await session.run(query, { targetSkill: targetSkill || 'JavaScript' });
    const pathways = result.records.map(rec => ({
      developer: rec.get('developer'),
      title: rec.get('title'),
      prerequisiteSkill: rec.get('prerequisiteSkill'),
      proficiency: rec.get('proficiency')
    }));
    res.json({ success: true, targetSkill: targetSkill || 'JavaScript', pathways });
  } catch (error) {
    res.status(500).json({ error: error.message });
  } finally {
    await session.close();
  }
});

app.get('/api/recommendations/project-team/:projectId', async (req, res) => {
  const { projectId } = req.params;
  const session = driver.session();

  const query = \`
    MATCH (p:Project {id: $projectId})-[:USES_SKILL]->(requiredSkill:Skill)
    MATCH (requiredSkill)<-[:REQUIRES_KNOWLEDGE_OF*0..2]-(subSkill:Skill)<-[:HAS_SKILL]-(dev:Developer)
    RETURN p.name AS project, 
           dev.name AS candidate, 
           dev.title AS candidateTitle,
           collect(DISTINCT subSkill.name) AS matchingSkills,
           count(DISTINCT subSkill) AS skillMatchCount
    ORDER BY skillMatchCount DESC
  \`;

  try {
    const result = await session.run(query, { projectId });
    const candidates = result.records.map(rec => ({
      project: rec.get('project'),
      candidate: rec.get('candidate'),
      title: rec.get('candidateTitle'),
      matchingSkills: rec.get('matchingSkills'),
      skillMatchCount: rec.get('skillMatchCount').toNumber()
    }));
    res.json({ success: true, candidates });
  } catch (error) {
    res.status(500).json({ error: error.message });
  } finally {
    await session.close();
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(\`DevGraph Express server running on port \${PORT}\`);
});
`,

  'client/package.json': `{
  "name": "devgraph-client",
  "version": "1.0.0",
  "private": true,
  "proxy": "http://localhost:5000",
  "dependencies": {
    "react": "^18.3.1",
    "react-dom": "^18.3.1",
    "react-scripts": "5.0.1"
  },
  "scripts": {
    "start": "react-scripts start",
    "build": "react-scripts build"
  },
  "browserslist": {
    "production": [
      ">0.2%",
      "not dead",
      "not op_mini all"
    ],
    "development": [
      "last 1 chrome version",
      "last 1 firefox version",
      "last 1 safari version"
    ]
  }
}
`,

  'client/public/index.html': `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>DevGraph - CognoDB Skill Explorer</title>
  </head>
  <body style="margin: 0; background-color: #f8fafc;">
    <div id="root"></div>
  </body>
</html>
`,

  'client/src/index.js': `import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
`,

  'client/src/App.js': `import React, { useState, useEffect } from 'react';

function App() {
  const [activeTab, setActiveTab] = useState('pathway');
  const [selectedSkill, setSelectedSkill] = useState('JavaScript');
  const [selectedProject, setSelectedProject] = useState('p2');
  const [pathways, setPathways] = useState([]);
  const [teamMatches, setTeamMatches] = useState([]);
  const [overview, setOverview] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchPathways = async (skill) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(\`/api/recommendations/pathway?targetSkill=\${encodeURIComponent(skill)}\`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.details || data.error || 'Failed to fetch pathways');
      setPathways(data.pathways || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchTeamMatches = async (projectId) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(\`/api/recommendations/project-team/\${projectId}\`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.details || data.error || 'Failed to fetch team candidates');
      setTeamMatches(data.candidates || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchOverview = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/graph/overview');
      const data = await res.json();
      if (!res.ok) throw new Error(data.details || data.error || 'Failed to fetch graph overview');
      setOverview(data.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'pathway') fetchPathways(selectedSkill);
    if (activeTab === 'team') fetchTeamMatches(selectedProject);
    if (activeTab === 'overview') fetchOverview();
  }, [activeTab, selectedSkill, selectedProject]);

  return (
    <div style={{ fontFamily: 'Segoe UI, Roboto, sans-serif', maxWidth: '1100px', margin: '0 auto', padding: '32px 16px' }}>
      <header style={{ borderBottom: '2px solid #e2e8f0', paddingBottom: '20px', marginBottom: '24px' }}>
        <h1 style={{ color: '#0f172a', margin: '0 0 8px 0', fontSize: '28px' }}>DevGraph: CognoDB Knowledge Engine</h1>
        <p style={{ color: '#64748b', margin: 0, fontSize: '15px' }}>
          Interactive skill dependency analysis & team recommendation powered by graph traversals.
        </p>
      </header>

      <div style={{ display: 'flex', gap: '8px', marginBottom: '24px' }}>
        <button
          onClick={() => setActiveTab('pathway')}
          style={{
            padding: '10px 18px',
            borderRadius: '6px',
            border: 'none',
            fontWeight: 600,
            cursor: 'pointer',
            backgroundColor: activeTab === 'pathway' ? '#2563eb' : '#e2e8f0',
            color: activeTab === 'pathway' ? '#ffffff' : '#475569'
          }}
        >
          Multi-Hop Skill Pathways
        </button>
        <button
          onClick={() => setActiveTab('team')}
          style={{
            padding: '10px 18px',
            borderRadius: '6px',
            border: 'none',
            fontWeight: 600,
            cursor: 'pointer',
            backgroundColor: activeTab === 'team' ? '#2563eb' : '#e2e8f0',
            color: activeTab === 'team' ? '#ffffff' : '#475569'
          }}
        >
          Project Team Matcher
        </button>
        <button
          onClick={() => setActiveTab('overview')}
          style={{
            padding: '10px 18px',
            borderRadius: '6px',
            border: 'none',
            fontWeight: 600,
            cursor: 'pointer',
            backgroundColor: activeTab === 'overview' ? '#2563eb' : '#e2e8f0',
            color: activeTab === 'overview' ? '#ffffff' : '#475569'
          }}
        >
          Full Graph View
        </button>
      </div>

      {error && (
        <div style={{ padding: '16px', backgroundColor: '#fef2f2', border: '1px solid #fecaca', borderRadius: '8px', color: '#991b1b', marginBottom: '24px' }}>
          <strong>Error:</strong> {error}
        </div>
      )}

      {activeTab === 'pathway' && (
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '20px' }}>
            <label style={{ fontWeight: 600, color: '#334155' }}>Select Prerequisite Skill Domain:</label>
            <select
              value={selectedSkill}
              onChange={(e) => setSelectedSkill(e.target.value)}
              style={{ padding: '8px 12px', borderRadius: '6px', border: '1px solid #cbd5e1' }}
            >
              <option value="JavaScript">JavaScript</option>
              <option value="Graph Databases">Graph Databases</option>
              <option value="Node.js">Node.js</option>
            </select>
          </div>

          {loading ? (
            <div style={{ padding: '30px', textAlign: 'center', color: '#64748b' }}>Traversing graph...</div>
          ) : pathways.length === 0 ? (
            <div style={{ padding: '30px', border: '2px dashed #cbd5e1', borderRadius: '8px', textAlign: 'center', color: '#64748b' }}>
              No developers found holding prerequisite skills for "{selectedSkill}".
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '16px' }}>
              {pathways.map((item, idx) => (
                <div key={idx} style={{ padding: '16px', border: '1px solid #e2e8f0', borderRadius: '8px', backgroundColor: '#ffffff' }}>
                  <h3 style={{ margin: '0 0 4px 0', fontSize: '18px', color: '#0f172a' }}>{item.developer}</h3>
                  <span style={{ fontSize: '12px', color: '#64748b', display: 'block', marginBottom: '12px' }}>{item.title}</span>
                  <div style={{ padding: '8px', backgroundColor: '#f8fafc', borderRadius: '4px', fontSize: '13px' }}>
                    <div><strong>Prerequisite:</strong> {item.prerequisiteSkill}</div>
                    <div><strong>Proficiency:</strong> <span style={{ color: '#16a34a', fontWeight: 600 }}>{item.proficiency}</span></div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'team' && (
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '20px' }}>
            <label style={{ fontWeight: 600, color: '#334155' }}>Select Target Project:</label>
            <select
              value={selectedProject}
              onChange={(e) => setSelectedProject(e.target.value)}
              style={{ padding: '8px 12px', borderRadius: '6px', border: '1px solid #cbd5e1' }}
            >
              <option value="p1">p1 - Analytics Dashboard</option>
              <option value="p2">p2 - Knowledge Graph Platform</option>
            </select>
          </div>

          {loading ? (
            <div style={{ padding: '30px', textAlign: 'center', color: '#64748b' }}>Calculating candidate match score...</div>
          ) : teamMatches.length === 0 ? (
            <div style={{ padding: '30px', border: '2px dashed #cbd5e1', borderRadius: '8px', textAlign: 'center', color: '#64748b' }}>
              No candidates match requirements for this project.
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '16px' }}>
              {teamMatches.map((cand, idx) => (
                <div key={idx} style={{ padding: '16px', border: '1px solid #e2e8f0', borderRadius: '8px', backgroundColor: '#ffffff' }}>
                  <h3 style={{ margin: '0 0 4px 0', fontSize: '18px', color: '#0f172a' }}>{cand.candidate}</h3>
                  <span style={{ fontSize: '12px', color: '#64748b', display: 'block', marginBottom: '12px' }}>{cand.title}</span>
                  <div style={{ padding: '8px', backgroundColor: '#f8fafc', borderRadius: '4px', fontSize: '13px' }}>
                    <div><strong>Graph Match Score:</strong> {cand.skillMatchCount} node overlap(s)</div>
                    <div style={{ marginTop: '4px' }}><strong>Skills:</strong> {cand.matchingSkills.join(', ')}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'overview' && (
        <div>
          {loading ? (
            <div style={{ padding: '30px', textAlign: 'center', color: '#64748b' }}>Fetching complete graph...</div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', backgroundColor: '#ffffff', border: '1px solid #e2e8f0' }}>
              <thead>
                <tr style={{ backgroundColor: '#f1f5f9', textAlign: 'left' }}>
                  <th style={{ padding: '12px', borderBottom: '1px solid #e2e8f0' }}>Developer</th>
                  <th style={{ padding: '12px', borderBottom: '1px solid #e2e8f0' }}>Role Title</th>
                  <th style={{ padding: '12px', borderBottom: '1px solid #e2e8f0' }}>Skill Node</th>
                  <th style={{ padding: '12px', borderBottom: '1px solid #e2e8f0' }}>Proficiency</th>
                </tr>
              </thead>
              <tbody>
                {overview.map((row, idx) => (
                  <tr key={idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '12px' }}>{row.developer}</td>
                    <td style={{ padding: '12px', color: '#64748b' }}>{row.title}</td>
                    <td style={{ padding: '12px', fontWeight: 600 }}>{row.skill}</td>
                    <td style={{ padding: '12px', color: '#16a34a' }}>{row.proficiency}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}

export default App;
`
};

Object.entries(files).forEach(([filePath, content]) => {
  const fullPath = path.join(__dirname, filePath);
  const dir = path.dirname(fullPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(fullPath, content.trim() + '\n', 'utf8');
  console.log(`[Created File]: ${filePath}`);
});

console.log('\nProject structure generated successfully!');