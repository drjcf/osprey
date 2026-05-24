const admin = require('firebase-admin');

const PREFIX = 'osprey';

function db() {
  return admin.firestore();
}

function col(name) {
  return db().collection(`${PREFIX}_${name}`);
}

function compCol(name) {
  return db().collection(`comp_${name}`);
}

module.exports = { db, col, compCol };
