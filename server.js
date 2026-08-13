const express = require('express');
const cors = require('cors');
const path = require('path');
const driver = require('./src/config/db');

const app = express();
app.use(cors());
app.use(express.json());

const api = express.Router();

api.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

api.use(async (req, res, next) => {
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
  const { targetSkill } = req.query;
  const session = driver.session();
  
  const query = `
    MATCH (target:Skill {name: $targetSkill})<-[:REQUIRES_KNOWLEDGE_OF*1..3]-(prereq:Skill)<-[r:HAS_SKILL]-(dev:Developer)
    RETURN dev.name AS developer, dev.title AS title, prereq.name AS prerequisiteSkill, r.proficiency AS proficiency
  `;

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

api.get('/recommendations/project-team/:projectId', async (req, res) => {
  const { projectId } = req.params;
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
