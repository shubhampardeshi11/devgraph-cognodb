import React, { useState, useEffect } from 'react';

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
      const res = await fetch(`/api/recommendations/pathway?targetSkill=${encodeURIComponent(skill)}`);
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
      const res = await fetch(`/api/recommendations/project-team/${projectId}`);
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
