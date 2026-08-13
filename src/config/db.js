const neo4j = require('neo4j-driver');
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
