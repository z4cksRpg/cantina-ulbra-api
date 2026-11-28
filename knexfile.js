'use strict';
const path = require('node:path');

module.exports = {
  development: {
    client: 'sqlite3',
    connection: {
      filename: process.env.DB_FILE || path.join(__dirname, 'src/database/cantina.sqlite3')
    },
    useNullAsDefault: true,
    pool: {
      min: 1, max: 1,
      afterCreate(connection, done) {
        connection.run('PRAGMA foreign_keys = ON', error => {
          if (error) return done(error, connection);
          connection.run('PRAGMA busy_timeout = 5000', err => done(err, connection));
        });
      }
    },
    migrations: { directory: path.join(__dirname, 'src/database/migrations') },
    seeds: { directory: path.join(__dirname, 'src/database/seeds') }
  }
};
