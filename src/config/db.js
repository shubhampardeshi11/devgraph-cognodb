const neo4j = require('neo4j-driver');
require('dotenv').config();

const uri = process.env.COGNODB_URI;
const user = process.env.COGNODB_USER || 'cognodb';
const password = process.env.COGNODB_PASSWORD;

const hasRealCognoDbConfig = () => {
  const cleanUri = (uri || '').trim();
  const cleanPassword = (password || '').trim();

  return Boolean(
    cleanUri &&
    cleanPassword &&
    !cleanUri.includes('<your-instance-id>') &&
    !cleanPassword.includes('<your-generated-password>') &&
    !cleanUri.includes('<') &&
    !cleanPassword.includes('<')
  );
};

let driver = null;

if (hasRealCognoDbConfig()) {
  driver = neo4j.driver(
    uri,
    neo4j.auth.basic(user, password),
    {
      maxConnectionPoolSize: 25,
      connectionTimeout: 10000,
    }
  );
} else {
  console.warn('WARN: COGNODB_URI / COGNODB_PASSWORD not configured. The app will start in demo mode until you add valid CognoDB credentials.');
}

module.exports = driver;
