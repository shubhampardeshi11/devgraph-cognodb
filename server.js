const express = require('express');
const cors = require('cors');
const path = require('path');
const driver = require('./src/config/db');

const app = express();
app.use(cors());
app.use(express.json());

const fallbackOverview = [
  { developer: 'Aarav Sharma', title: 'Full-Stack Developer', skill: 'JavaScript', proficiency: 'Expert' },
  { developer: 'Aarav Sharma', title: 'Full-Stack Developer', skill: 'React', proficiency: 'Advanced' },
  { developer: 'Neha Gupta', title: 'Backend Engineer', skill: 'Node.js', proficiency: 'Expert' },
  { developer: 'Neha Gupta', title: 'Backend Engineer', skill: 'Cypher', proficiency: 'Advanced' },
  { developer: 'Rohan Mehta', title: 'Frontend Specialist', skill: 'React', proficiency: 'Expert' },
  { developer: 'Priya Nair', title: 'Data Engineer', skill: 'Graph Databases', proficiency: 'Expert' }
];

const fallbackPathways = {
  JavaScript: [
    { developer: 'Aarav Sharma', title: 'Full-Stack Developer', prerequisiteSkill: 'React', proficiency: 'Advanced' },
    { developer: 'Rohan Mehta', title: 'Frontend Specialist', prerequisiteSkill: 'React', proficiency: 'Expert' }
  ],
  'Graph Databases': [
    { developer: 'Priya Nair', title: 'Data Engineer', prerequisiteSkill: 'Cypher', proficiency: 'Expert' },
    { developer: 'Neha Gupta', title: 'Backend Engineer', prerequisiteSkill: 'Cypher', proficiency: 'Advanced' }
  ],
  'Node.js': [
    { developer: 'Neha Gupta', title: 'Backend Engineer', prerequisiteSkill: 'JavaScript', proficiency: 'Expert' },
    { developer: 'Aarav Sharma', title: 'Full-Stack Developer', prerequisiteSkill: 'JavaScript', proficiency: 'Intermediate' }
  ]
};

const fallbackProjectMatches = {
  p1: [
    { project: 'Analytics Dashboard', candidate: 'Aarav Sharma', title: 'Full-Stack Developer', matchingSkills: ['JavaScript', 'React', 'Node.js'], skillMatchCount: 3 },
    { project: 'Analytics Dashboard', candidate: 'Neha Gupta', title: 'Backend Engineer', matchingSkills: ['Node.js'], skillMatchCount: 1 }
  ],
  p2: [
    { project: 'Knowledge Graph Platform', candidate: 'Priya Nair', title: 'Data Engineer', matchingSkills: ['Cypher', 'Graph Databases'], skillMatchCount: 2 },
    { project: 'Knowledge Graph Platform', candidate: 'Neha Gupta', title: 'Backend Engineer', matchingSkills: ['Cypher', 'Graph Databases'], skillMatchCount: 2 }
  ]
};

const api = express.Router();

api.get('/health', (req, res) => {
  res.json({ status: 'ok', mode: driver ? 'cognodb' : 'demo' });
});

api.use(async (req, res, next) => {
  if (!driver) {
    return next();
  }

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

api.get('/graph/overview', async (req, res) => {
  if (!driver) {
    return res.json({ success: true, data: fallbackOverview, mode: 'demo' });
  }

  const session = driver.session();
  try {
    const result = await session.run(`
      MATCH (d:Developer)-[r:HAS_SKILL]->(s:Skill)
      RETURN d.name AS developer, d.title AS title, s.name AS skill, r.proficiency AS proficiency
      LIMIT 50
    `);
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

api.get('/recommendations/pathway', async (req, res) => {
  const targetSkill = req.query.targetSkill || 'JavaScript';

  if (!driver) {
    return res.json({ success: true, targetSkill, pathways: fallbackPathways[targetSkill] || [], mode: 'demo' });
  }

  const session = driver.session();
  
  const query = `
    MATCH (target:Skill {name: $targetSkill})<-[:REQUIRES_KNOWLEDGE_OF*1..3]-(prereq:Skill)<-[r:HAS_SKILL]-(dev:Developer)
    RETURN dev.name AS developer, dev.title AS title, prereq.name AS prerequisiteSkill, r.proficiency AS proficiency
  `;

  try {
    const result = await session.run(query, { targetSkill });
    const pathways = result.records.map(rec => ({
      developer: rec.get('developer'),
      title: rec.get('title'),
      prerequisiteSkill: rec.get('prerequisiteSkill'),
      proficiency: rec.get('proficiency')
    }));
    res.json({ success: true, targetSkill, pathways });
  } catch (error) {
    res.status(500).json({ error: error.message });
  } finally {
    await session.close();
  }
});

api.get('/recommendations/project-team/:projectId', async (req, res) => {
  const { projectId } = req.params;

  if (!driver) {
    return res.json({ success: true, candidates: fallbackProjectMatches[projectId] || [], mode: 'demo' });
  }

  const session = driver.session();

  const query = `
    MATCH (p:Project {id: $projectId})-[:USES_SKILL]->(requiredSkill:Skill)
    MATCH (requiredSkill)<-[:REQUIRES_KNOWLEDGE_OF*0..2]-(subSkill:Skill)<-[:HAS_SKILL]-(dev:Developer)
    RETURN p.name AS project, 
           dev.name AS candidate, 
           dev.title AS candidateTitle,
           collect(DISTINCT subSkill.name) AS matchingSkills,
           count(DISTINCT subSkill) AS skillMatchCount
    ORDER BY skillMatchCount DESC
  `;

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

app.use('/api', api);

if (process.env.NODE_ENV === 'production') {
  const clientBuild = path.join(__dirname, 'client/build');
  app.use(express.static(clientBuild));
  app.get('*', (req, res) => {
    res.sendFile(path.join(clientBuild, 'index.html'));
  });
}

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`DevGraph Express server running on port ${PORT}`);
});
