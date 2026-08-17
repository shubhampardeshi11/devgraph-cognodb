const driver = require('../src/config/db');

if (!driver) {
  console.error('ERROR: Missing valid COGNODB_URI or COGNODB_PASSWORD in environment setup. Add real values to .env before running npm run seed.');
  process.exit(1);
}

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
        `CREATE (s:Skill {id: $id, name: $name, category: $category})`,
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
        `CREATE (d:Developer {id: $id, name: $name, title: $title, experienceYears: $experienceYears})`,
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
        `CREATE (p:Project {id: $id, name: $name, domain: $domain})`,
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
        `MATCH (a:Skill {id: $parent}), (b:Skill {id: $child})
         CREATE (a)-[:REQUIRES_KNOWLEDGE_OF]->(b)`,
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
        `MATCH (d:Developer {id: $devId}), (s:Skill {id: $skillId})
         CREATE (d)-[:HAS_SKILL {proficiency: $proficiency}]->(s)`,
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
        `MATCH (p:Project {id: $projectId}), (s:Skill {id: $skillId})
         CREATE (p)-[:USES_SKILL]->(s)`,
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
